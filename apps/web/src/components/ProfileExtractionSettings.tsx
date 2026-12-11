import { useState } from 'react';
import { Link } from 'react-router';
import { useCandidates } from '@/app/ai-candidates';
import { describeError, type Candidate, type CandidateField, type CandidateValue } from '@/app/api';
import { useApp } from '@/app/store';
import { SectionCard } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

const labels: Record<CandidateField, string> = {
  interests: '兴趣',
  weeklyHours: '每周投入',
  teamPreference: '组队偏好',
  improveCourses: '想提升的课程',
  target: '目标加权',
  recommendationIntent: '推免意向',
};

const opLabels: Record<Candidate['op'], string> = { add: '新增', remove: '移除', set: '改为' };

function displayValue(field: CandidateField, value: CandidateValue | undefined) {
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) return '未设置';
  if (Array.isArray(value)) return value.join('、');
  if (typeof value === 'boolean') return value ? '考虑推免' : '暂不考虑推免';
  if (field === 'weeklyHours') return `${value} 小时`;
  return String(value);
}

function candidateTitle(item: Candidate) {
  const week = item.scope === 'week' ? `本周（${item.weekStart ?? ''} 起）` : '';
  return `${week}${labels[item.field]} · ${opLabels[item.op]}`;
}

export function ProfileAISummary() {
  const { consent, profileRecord } = useApp();
  const { items, clarifications, weeklyHours, error } = useCandidates();
  const fields = (Object.keys(labels) as CandidateField[]).filter((field) => profileRecord?.meta[field]?.source === 'ai');
  const hasWeeklyOverride = weeklyHours !== null && weeklyHours !== profileRecord?.weeklyHours;
  const pendingCount = items?.length ?? 0;

  return <SectionCard title="AI 画像摘要" actions={<Button asChild variant="outline" size="sm">
    <Link to="/app/account#ai-profile">{pendingCount || clarifications.length ? '查看建议' : '画像提取设置'}</Link>
  </Button>}>
    {fields.length || hasWeeklyOverride ? <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {fields.map((field) => <div key={field} className="min-w-0 border border-line/60 px-3 py-2">
        <dt className="flex flex-wrap items-center justify-between gap-2 font-medium">
          {labels[field]}<Badge variant="outline">{profileRecord?.meta[field]?.automatic ? 'AI 已应用' : '你已确认'}</Badge>
        </dt>
        <dd className="mt-1 wrap-break-word">{displayValue(field, profileRecord?.[field])}</dd>
      </div>)}
      {hasWeeklyOverride ? <div className="border border-line/60 px-3 py-2">
        <dt className="font-medium">本周投入</dt><dd>{weeklyHours} 小时</dd>
      </div> : null}
    </dl> : <p className="text-sm text-ink-2">{consent?.extractProfile ? '暂无已应用的 AI 画像信息' : '画像提取未开启'}</p>}
    {pendingCount ? <div className="mt-3 space-y-2 border-t border-line/60 pt-3 text-sm">
      <h3 className="font-medium">待确认建议 <span className="text-ink-2">{pendingCount} 项</span></h3>
      <ul className="space-y-1 text-ink-2">
        {items?.slice(0, 3).map((item) => <li key={item.id}>{labels[item.field]} · {displayValue(item.field, item.value)}</li>)}
      </ul>
    </div> : null}
    {clarifications.length ? <p className="mt-2 text-sm text-ink-2">{clarifications.length} 项需补充</p> : null}
    {error ? <p role="alert" className="mt-2 text-sm text-destructive-ink">{error}</p> : null}
  </SectionCard>;
}

export function ProfileExtractionSettings({ hasUnsavedEdits }: { hasUnsavedEdits: boolean }) {
  const { api, consent, profileRecord, profileBusy, setAIConsent, confirmCandidate } = useApp();
  const { items, clarifications, weeklyHours, error: loadError, refresh, remove, dismiss } = useCandidates();
  const [saving, setSaving] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (field: 'extractProfile' | 'autoApplyProfile', enabled: boolean) => {
    setSaving(true);
    setError(null);
    setStatus(null);
    try {
      await setAIConsent({ [field]: enabled });
      refresh();
      const label = field === 'extractProfile' ? '画像提取' : '自动应用偏好';
      setStatus(enabled ? `已开启${label}` : `已关闭${label}`);
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setSaving(false);
    }
  };

  const decide = async (item: Candidate, accept: boolean) => {
    setWorking(item.id);
    setError(null);
    setStatus(null);
    try {
      if (accept) await confirmCandidate(item.id);
      else await api(`/profile/candidates/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      remove(item.id);
      setStatus(accept ? `已更新${item.scope === 'week' ? '本周' : '画像中的'}${labels[item.field]}` : `已拒绝${labels[item.field]}建议`);
    } catch (cause) {
      setError(describeError(cause));
      refresh();
    } finally {
      setWorking(null);
    }
  };

  const close = async (id: string) => {
    setWorking(id);
    setError(null);
    try {
      await api(`/profile/clarifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
      dismiss(id);
    } catch (cause) {
      setError(describeError(cause));
      refresh();
    } finally {
      setWorking(null);
    }
  };

  return (
    <section id="ai-profile" className="scroll-mt-24">
      <SectionCard title="AI 画像提取">
        <div className="space-y-6">
          <div className="flex items-start justify-between gap-6 border-b border-line pb-6 first:border-b-0">
            <div className="space-y-1">
              <Label htmlFor="extract-profile">从对话提取学业偏好</Label>
              <p id="extract-profile-description" className="text-sm text-muted-foreground">
                星伴会在后台分析你发送的消息，整理你明确表达的学业偏好。
              </p>
            </div>
            <Switch id="extract-profile" aria-describedby="extract-profile-description" checked={consent?.extractProfile === true}
              disabled={!consent || saving || working !== null} onCheckedChange={(enabled) => void toggle('extractProfile', enabled)} />
          </div>
          {consent?.extractProfile ? (
            <div className="flex items-start justify-between gap-6 border-b border-line pb-6">
              <div className="space-y-1">
                <Label htmlFor="auto-apply-profile">自动应用明确偏好</Label>
                <p id="auto-apply-profile-description" className="text-sm text-muted-foreground">
                  星伴会自动填写空白偏好，也可更新此前自动填写的值。已确认的偏好和本周临时安排留待你核对。
                </p>
              </div>
              <Switch id="auto-apply-profile" aria-describedby="auto-apply-profile-description" checked={consent.autoApplyProfile === true}
                disabled={saving || working !== null} onCheckedChange={(enabled) => void toggle('autoApplyProfile', enabled)} />
            </div>
          ) : null}
          {status ? <p role="status" className="text-sm text-muted-foreground">{status}</p> : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {consent?.extractProfile ? (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-medium">待确认建议</h3>
                <Button size="sm" variant="outline" onClick={refresh}>刷新</Button>
              </div>
              {loadError ? <p role="alert" className="text-sm text-destructive">{loadError}</p> : null}
              {!items?.length && !clarifications.length && !loadError ? <p className="text-sm text-muted-foreground">{items ? '暂无待确认建议' : '正在读取建议…'}</p> : null}
              {items?.length && hasUnsavedEdits ? <p className="text-sm text-muted-foreground">请先保存或取消当前画像编辑，再确认建议。</p> : null}
              {weeklyHours !== null && weeklyHours !== profileRecord?.weeklyHours ? (
                <p className="text-sm text-muted-foreground">本周按每周 {weeklyHours} 小时安排，画像里的长期投入仍是 {displayValue('weeklyHours', profileRecord?.weeklyHours)}。</p>
              ) : null}
              <ul className="space-y-3">
                {items?.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 border border-line px-4 py-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium">{candidateTitle(item)}</p>
                      <p className="text-sm text-muted-foreground break-words">原值 {displayValue(item.field, item.previous)} → 新值 {displayValue(item.field, item.value)}</p>
                      {item.op !== 'set' ? <p className="text-sm break-words">本次{opLabels[item.op]}：{displayValue(item.field, item.delta)}</p> : null}
                    </div>
                    <div className="flex gap-3">
                      <Button size="sm" variant="outline" disabled={saving || working !== null} aria-label={`拒绝${labels[item.field]}建议`} onClick={() => void decide(item, false)}>拒绝</Button>
                      <Button size="sm" disabled={saving || working !== null || profileBusy || hasUnsavedEdits} aria-label={`确认${labels[item.field]}建议`} onClick={() => void decide(item, true)}>确认</Button>
                    </div>
                  </li>
                ))}
              </ul>
              {clarifications.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="text-base font-medium">需要你补充一句</h3>
                  <ul className="space-y-3">
                    {clarifications.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 border border-line px-4 py-3">
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm break-words">{item.question}</p>
                          <p className="text-sm text-muted-foreground">可能涉及：{item.fields.map((field) => labels[field]).join('、')}</p>
                        </div>
                        <Button size="sm" variant="outline" disabled={working !== null} onClick={() => void close(item.id)}>知道了</Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </SectionCard>
    </section>
  );
}
