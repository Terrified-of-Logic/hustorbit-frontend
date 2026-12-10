import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError, describeError } from '@/app/api';
import { buildSystemPrompt } from '@hustorbit/rules';
import { useChatContext } from '@/app/chat-context';
import { useApp, useBingyan, useProfile, useSettings } from '@/app/store';
import { PageHeader, SectionCard } from '@/components/common';
import { ProfileExtractionSettings } from '@/components/ProfileExtractionSettings';
import { ProfileFields, profileDraft, toProfile, type ProfileDraft } from '@/components/ProfileFields';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { dateTime } from '@/lib/format';

const STATUS_TEXT = {
  disconnected: '未连接',
  connected: '已连接',
  expired: 'Key 已失效',
} as const;

export function AccountPage() {
  const { account, logout, consent, setAIConsent, revertPreference, personalization, setPersonalization, changePassword } = useApp();
  const { record, busy, saveProfile } = useProfile();
  const { target } = useSettings();
  const { status, keyMasked, updatedAt, connect, disconnect, bindingPending } = useBingyan();
  const ctx = useChatContext();
  const navigate = useNavigate();
  const { hash } = useLocation();

  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [targetDraft, setTargetDraft] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [targetError, setTargetError] = useState<string | null>(null);
  const [key, setKey] = useState('');
  const [password, setPassword] = useState({ current: '', next: '', confirm: '' });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [revertField, setRevertField] = useState('interests');
  const [revertMessage, setRevertMessage] = useState('');
  const [consentError, setConsentError] = useState('');
  const [consentBusy, setConsentBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  useEffect(() => {
    if (hash === '#ai-profile') document.getElementById('ai-profile')?.scrollIntoView();
  }, [hash]);

  const prompt = ctx ? buildSystemPrompt(ctx) : '';

  const downloadPrompt = () => {
    const blob = new Blob([prompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hustorbit-prompt.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="账号" description="管理密码、画像、冰岩连接和 AI 授权" />

      <SectionCard title="账号信息" description="注册只要昵称和密码">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <span className="text-muted-foreground">昵称：</span>
            {account?.nickname}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            <LogOut className="size-3.5" />
            退出登录
          </Button>
        </div>
      </SectionCard>

      <SectionCard title="修改密码" description="需要先验证当前密码">
        <form className="space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          setPasswordError('');
          setPasswordMessage('');
          if (password.next.length < 6) { setPasswordError('新密码至少 6 个字符'); return; }
          if (password.next !== password.confirm) { setPasswordError('两次输入的新密码不一致'); return; }
          setPasswordBusy(true);
          try {
            await changePassword(password.current, password.next);
            setPassword({ current: '', next: '', confirm: '' });
            setPasswordMessage('密码已修改，其他设备上的登录已失效');
          } catch (cause) {
            const fields = cause instanceof ApiError ? cause.fields : {};
            setPasswordError(fields.currentPassword ?? fields.newPassword ?? describeError(cause));
          } finally {
            setPasswordBusy(false);
          }
        }}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Label className="flex flex-col items-start gap-1.5">当前密码
              <Input type="password" autoComplete="current-password" maxLength={72} required value={password.current}
                onChange={(event) => setPassword({ ...password, current: event.target.value })} />
            </Label>
            <Label className="flex flex-col items-start gap-1.5">新密码
              <Input type="password" autoComplete="new-password" minLength={6} maxLength={72} required value={password.next}
                onChange={(event) => setPassword({ ...password, next: event.target.value })} />
            </Label>
            <Label className="flex flex-col items-start gap-1.5">确认新密码
              <Input type="password" autoComplete="new-password" minLength={6} maxLength={72} required value={password.confirm}
                onChange={(event) => setPassword({ ...password, confirm: event.target.value })} />
            </Label>
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={passwordBusy || !password.current || !password.next || !password.confirm}>
              保存新密码
            </Button>
            {passwordMessage ? <p role="status" className="text-sm text-success-ink">{passwordMessage}</p> : null}
          </div>
          {passwordError ? <p role="alert" className="text-sm text-destructive">{passwordError}</p> : null}
        </form>
      </SectionCard>

      <SectionCard
        title="画像"
        description="修改后，比赛推荐、培养方案和建议课程随之更新"
        actions={<div className="flex gap-2">
          {draft ? <Button variant="outline" size="sm" disabled={busy} onClick={() => { setDraft(null); setProfileError(null); }}>取消</Button> : null}
          <Button type="submit" form="account-profile" size="sm" disabled={busy || !draft}>{saved ? '已保存' : '保存画像'}</Button>
        </div>}
      >
        <form id="account-profile" onSubmit={async (event) => {
          event.preventDefault();
          if (!draft) return;
          setProfileError(null);
          try {
            await saveProfile(toProfile(draft));
            setDraft(null);
            setSaved(true);
          } catch (cause) { setProfileError(describeError(cause)); }
        }}>
          <ProfileFields value={draft ?? profileDraft(record)} onChange={(next) => { setDraft(next); setSaved(false); }} />
          {profileError ? <p role="alert" className="mt-3 text-sm text-destructive">{profileError}</p> : null}
        </form>
        {record ? <div className="mt-4 space-y-2 border-t pt-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Label htmlFor="revert-preference">恢复上一个偏好值</Label>
            <select id="revert-preference" className="rounded border bg-background p-1" value={revertField}
              onChange={(event) => { setRevertField(event.target.value); setRevertMessage(''); }}>
              {Object.entries({ interests: '兴趣', competitionExperience: '竞赛经历', weeklyHours: '每周投入',
                teamPreference: '组队偏好', improveCourses: '想提升的课程', recommendationIntent: '推免意向', target: '目标加权' })
                .map(([field, label]) => <option value={field} key={field}>{label}</option>)}
            </select>
            <Button size="sm" variant="outline" disabled={busy || draft !== null || targetDraft !== null} onClick={async () => {
              setRevertMessage('');
              try { await revertPreference(revertField); setRevertMessage('已恢复上一个值'); }
              catch (cause) { setRevertMessage(describeError(cause)); }
            }}>恢复</Button>
          </div>
          {revertMessage ? <p role="status" className="text-sm">{revertMessage}</p> : null}
        </div> : null}
      </SectionCard>

      <SectionCard title="目标加权" description="保研线暂无公开数据，目标由你自己设定">
        <div className="space-y-3">
          <div className="flex items-center gap-4">
            <Slider aria-label="目标加权" className="flex-1" min={60} max={100} step={0.5} value={[targetDraft ?? target]} onValueChange={([value]) => setTargetDraft(value)} />
            <span className="w-14 text-right text-[16px] leading-[24px] font-semibold tabular">{(targetDraft ?? target).toFixed(1)}</span>
          </div>
          {targetDraft !== null ? <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => { setTargetDraft(null); setTargetError(null); }}>取消</Button>
            <Button size="sm" disabled={busy} onClick={async () => {
              setTargetError(null);
              try { await saveProfile({ target: targetDraft }); setTargetDraft(null); }
              catch (cause) { setTargetError(describeError(cause)); }
            }}>保存目标</Button>
          </div> : null}
          {targetError ? <p role="alert" className="text-sm text-destructive">{targetError}</p> : null}
        </div>
      </SectionCard>

      <SectionCard title="冰岩连接" description="断开后清除冰岩课表与已修课程缓存，已录入成绩继续保留">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant={status === 'connected' ? 'default' : status === 'disconnected' ? 'outline' : 'destructive'}>{STATUS_TEXT[status]}</Badge>
            {keyMasked ? <span className="text-muted-foreground">{keyMasked}</span> : null}
            {updatedAt ? <span className="text-muted-foreground">绑定于 {dateTime(updatedAt)}</span> : null}
          </div>
          {status !== 'connected' ? (
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[240px] flex-1 space-y-1.5">
                <Label htmlFor="bingyan-key">冰岩 Key</Label>
                <Input
                  id="bingyan-key"
                  type="password"
                  value={key}
                  placeholder="在 open.bingyan.net/keys 申请"
                  onChange={(event) => setKey(event.target.value)}
                />
              </div>
              <Button
                disabled={bindingPending}
                onClick={async () => {
                  setKeyError(null);
                  try { await connect(key); setKey(''); }
                  catch (cause) { setKeyError(describeError(cause)); }
                }}
              >
                连接
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" disabled={bindingPending} onClick={async () => {
              setKeyError(null);
              try { await disconnect(); } catch (cause) { setKeyError(describeError(cause)); }
            }}>
              断开连接
            </Button>
          )}
          {keyError ? <p className="text-sm text-destructive">{keyError}</p> : null}
        </div>
      </SectionCard>

      <SectionCard title="AI 上下文授权" description="选择可用于回答的个人数据">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="personalization-enabled">个性化推荐与 AI 上下文</Label>
            <Switch id="personalization-enabled" checked={personalization} disabled={consentBusy} onCheckedChange={async (value) => {
              setConsentBusy(true);
              setConsentError('');
              try { await setPersonalization(value); }
              catch (cause) { setConsentError(describeError(cause)); }
              finally { setConsentBusy(false); }
            }} />
          </div>
          {([['shareProfile', '画像摘要'], ['shareCourses', '课程摘要'], ['shareGrades', '成绩摘要'], ['shareSchedule', '课表摘要']] as const).map(([field, label]) => (
            <div key={field} className="flex items-center justify-between">
              <Label htmlFor={field}>{label}</Label>
              <Switch id={field} checked={consent?.[field] ?? false} disabled={!consent || consentBusy} onCheckedChange={async (value) => {
                setConsentBusy(true);
                setConsentError('');
                try { await setAIConsent({ [field]: value }); }
                catch (cause) { setConsentError(describeError(cause)); }
                finally { setConsentBusy(false); }
              }} />
            </div>
          ))}
          {consentError ? <p role="alert" className="text-sm text-destructive">{consentError}</p> : null}
        </div>
      </SectionCard>

      <ProfileExtractionSettings hasUnsavedEdits={draft !== null || targetDraft !== null} />

      <SectionCard
        title="导出提示词"
        description="导出当前结论摘要，可直接贴给你自己的 AI"
        actions={
          <Button size="sm" variant="outline" onClick={downloadPrompt} disabled={!ctx}>
            下载 .txt
          </Button>
        }
      >
        <pre className="max-h-56 overflow-auto rounded-lg bg-muted/60 p-3 text-xs whitespace-pre-wrap">{prompt}</pre>
      </SectionCard>


    </div>
  );
}
