import { CurriculumMemberships } from '@/modules/academic/CurriculumChecks';
import { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { useResource } from '@/app/resources';
import { describeError, type ProfileInput } from '@/app/api';
import { useApp, useBingyan, useProfile, useSettings } from '@/app/store';
import { DisclosureSummary, PageHeader, SectionCard } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { ProfileAISummary, ProfileExtractionSettings } from '@/components/ProfileExtractionSettings';
import { ProfileFields, profileDraft, profileDraftComplete, toProfile, type ProfileDraft } from '@/components/ProfileFields';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PersonalData } from './PersonalData';
import { dateTime } from '@/lib/format';

const STATUS_TEXT = {
  disconnected: '未连接',
  connected: '已连接',
  expired: 'Key 已失效',
} as const;

const REVERT_FIELDS = {
  interests: '兴趣',
  weeklyHours: '每周投入',
  teamPreference: '组队偏好',
  improveCourses: '想提升的课程',
  recommendationIntent: '推免意向',
  target: '目标加权',
} as const;

type Tab = 'profile' | 'connect' | 'courses' | 'ai' | 'data';

const TAB_BY_HASH: Record<string, Tab> = { '#edit-profile': 'profile', '#ai-profile': 'ai', '#course-memberships': 'courses' };

export function AccountPage() {
  const { account, api, logout, consent, setAIConsent, revertPreference, personalization, setPersonalization } = useApp();
  const { record, busy, saveProfile } = useProfile();
  const { target } = useSettings();
  const { status, keyMasked, updatedAt, connect, disconnect, bindingPending } = useBingyan();
  const navigate = useNavigate();
  const { hash } = useLocation();

  const [tab, setTab] = useState<Tab>(() => TAB_BY_HASH[hash] ?? 'profile');
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const draftBase = useRef<ProfileDraft | null>(null);
  const [targetDraft, setTargetDraft] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [targetError, setTargetError] = useState<string | null>(null);
  const [key, setKey] = useState('');
  const [revertField, setRevertField] = useState<string>('interests');
  const [revertMessage, setRevertMessage] = useState('');
  const [consentError, setConsentError] = useState('');
  const [consentBusy, setConsentBusy] = useState(false);
  const [showBingyanProfile, setShowBingyanProfile] = useState(false);
  const suggestion = useResource<{ major?: string }>(api, showBingyanProfile && status === 'connected' ? '/bingyan/me' : null, account?.id);
  const [keyError, setKeyError] = useState<string | null>(null);

  useEffect(() => {
    const next = TAB_BY_HASH[hash];
    if (!next) return;
    setTab(next);
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  const editProfile = (value: ProfileDraft) => {
    draftBase.current ??= profileDraft(record);
    setDraft(value);
    setSaved(false);
  };
  const closeDraft = () => {
    draftBase.current = null;
    setDraft(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="个人设置" accent="brand" />

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="profile">画像</TabsTrigger>
          <TabsTrigger value="connect">连接</TabsTrigger>
          <TabsTrigger value="courses">课程</TabsTrigger>
          <TabsTrigger value="ai">AI</TabsTrigger>
          <TabsTrigger value="data">数据</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="workspace-split workspace-split-reverse lg:grid-rows-[auto_1fr]">
          <div className="min-w-0 space-y-4">
            <SectionCard title="账号">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <div><dt className="meta-zh">昵称</dt><dd>{account?.nickname}</dd></div>
                  <div><dt className="meta-zh">年级与届别</dt><dd>{record?.grade} · {record?.targetCohort} 届</dd></div>
                </dl>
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

            <ProfileAISummary />
          </div>
          <div id="edit-profile" className="min-w-0 scroll-mt-20 lg:col-start-2 lg:row-span-2 lg:row-start-1"><SectionCard title="画像">
            {status === 'connected' ? <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <Button size="sm" variant="outline" onClick={() => setShowBingyanProfile(true)}>读取冰岩专业</Button>
              {suggestion.loading ? <span role="status">正在读取冰岩资料…</span> : null}
              {suggestion.error ? <span role="alert">{suggestion.error} <Button size="sm" onClick={suggestion.reload}>重试</Button></span> : null}
              {suggestion.data?.major ? <><span>冰岩提供：{suggestion.data.major}</span>
                <Button size="sm" variant="outline" onClick={() => {
                  editProfile({ ...(draft ?? profileDraft(record)), major: suggestion.data?.major ?? '' });
                }}>填入专业</Button></> : suggestion.data ? <span>冰岩资料未填写专业。</span> : null}
            </div> : null}
            <form id="account-profile" className="space-y-4" onSubmit={async (event) => {
              event.preventDefault();
              if (!draft || !draftBase.current) return;
              setProfileError(null);
              try {
                const initial = toProfile(draftBase.current);
                const changed = Object.entries(toProfile(draft)).filter(([key, value]) =>
                  JSON.stringify(initial[key as keyof typeof initial]) !== JSON.stringify(value));
                if (changed.length) await saveProfile(Object.fromEntries(changed) as Partial<ProfileInput>);
                closeDraft();
                setSaved(true);
              } catch (cause) { setProfileError(describeError(cause)); }
            }}>
              <ProfileFields value={draft ?? profileDraft(record)} onChange={editProfile} />
              {/* 保存/取消贴着字段末尾，错误也在同一处；之前在卡片头，失败信息落在屏幕外。 */}
              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <Button type="submit" disabled={busy || !draft || !profileDraftComplete(draft)}>{busy ? '保存中…' : '保存画像'}</Button>
                {draft ? <Button type="button" variant="outline" disabled={busy} onClick={() => { closeDraft(); setProfileError(null); }}>取消</Button> : null}
                {profileError ? <p role="alert" className="text-sm text-destructive">{profileError}</p>
                  : saved ? <p role="status" className="text-sm text-muted-foreground">已保存</p>
                    : draft ? <p className="text-sm text-muted-foreground">有未保存的修改</p> : null}
              </div>
            </form>
            {record ? <details className="mt-4 space-y-2 border-t border-line pt-4">
              <DisclosureSummary>恢复上一个偏好值</DisclosureSummary>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <FieldSelect className="w-auto min-w-40" label="要恢复的偏好" value={revertField}
                  onChange={(next) => { setRevertField(next); setRevertMessage(''); }}
                  options={Object.entries(REVERT_FIELDS).map(([value, label]) => ({ value, label }))} />
                <Button size="sm" variant="outline" disabled={busy || draft !== null || targetDraft !== null} onClick={async () => {
                  setRevertMessage('');
                  try { await revertPreference(revertField); setRevertMessage('已恢复上一个值'); }
                  catch (cause) { setRevertMessage(describeError(cause)); }
                }}>恢复</Button>
                {revertMessage ? <p role="status" className="text-sm">{revertMessage}</p> : null}
              </div>
            </details> : null}
          </SectionCard></div>
          <SectionCard className="lg:col-start-1 lg:row-start-2" title="目标加权" description="保研线暂无公开数据，目标由你自己设定">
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
        </TabsContent>

        <TabsContent value="connect" className="max-w-3xl">
          <SectionCard title="冰岩连接" description="断开后清除冰岩课表与已修课程缓存，已录入成绩继续保留">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant={status === 'connected' ? 'default' : status === 'disconnected' ? 'outline' : 'destructive'}>{STATUS_TEXT[status]}</Badge>
                {keyMasked ? <span className="text-muted-foreground">{keyMasked}</span> : null}
                {updatedAt ? <span className="text-muted-foreground">绑定于 {dateTime(updatedAt)}</span> : null}
              </div>
              {status !== 'connected' ? (
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-0 flex-[1_1_14rem] space-y-1.5">
                    <Label htmlFor="bingyan-key">冰岩 Key</Label>
                    <Input
                      id="bingyan-key"
                      type="password"
                      value={key}
                      aria-describedby={keyError ? 'bingyan-key-error' : undefined}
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
              {keyError ? <p id="bingyan-key-error" role="alert" className="text-sm text-destructive">{keyError}</p> : null}
            </div>
          </SectionCard>
        </TabsContent>

        <TabsContent value="courses" className="max-w-4xl">
          <div id="course-memberships" className="scroll-mt-20"><CurriculumMemberships /></div>
        </TabsContent>

        <TabsContent value="ai" className="workspace-split workspace-split-reverse">
          <SectionCard title="AI 上下文授权" description="选择可用于回答的个人数据">
            <ul className="divide-y divide-line-strong">
              <li className="flex items-center justify-between gap-4 py-4 first:pt-0">
                <Label htmlFor="personalization-enabled" className="text-base">个性化推荐与 AI 上下文</Label>
                <Switch id="personalization-enabled" checked={personalization} disabled={consentBusy} onCheckedChange={async (value) => {
                  setConsentBusy(true);
                  setConsentError('');
                  try { await setPersonalization(value); }
                  catch (cause) { setConsentError(describeError(cause)); }
                  finally { setConsentBusy(false); }
                }} />
              </li>
              {([['shareProfile', '画像摘要'], ['shareCourses', '课程摘要'], ['shareGrades', '成绩摘要'], ['shareSchedule', '课表摘要']] as const).map(([field, label]) => (
                <li key={field} className="flex items-center justify-between gap-4 py-4">
                  <Label htmlFor={field} className="text-base">{label}</Label>
                  <Switch id={field} checked={consent?.[field] ?? false} disabled={!consent || consentBusy} onCheckedChange={async (value) => {
                    setConsentBusy(true);
                    setConsentError('');
                    try { await setAIConsent({ [field]: value }); }
                    catch (cause) { setConsentError(describeError(cause)); }
                    finally { setConsentBusy(false); }
                  }} />
                </li>
              ))}
              {consentError ? <li role="alert" className="py-3 text-sm text-destructive">{consentError}</li> : null}
            </ul>
          </SectionCard>
          <ProfileExtractionSettings hasUnsavedEdits={draft !== null || targetDraft !== null} />
        </TabsContent>

        <TabsContent value="data" className="max-w-3xl">
          <PersonalData />
        </TabsContent>
      </Tabs>
    </div>
  );
}
