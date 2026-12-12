import { useState } from 'react';
import type { PolicyClause, PolicyRecord } from '@/app/academic-data';
import type { Recognition } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useProfile } from '@/app/store';
import { DisclosureSummary, SectionCard } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RecognitionRules } from '@/modules/competitions/RecognitionRules';

interface RecommendationData {
  college: string;
  major: string;
  cohort: number;
  items: Recognition[];
  policies: PolicyRecord[];
  historicalPolicies?: PolicyRecord[];
}

function PolicyClauses({ items }: { items: PolicyClause[] }) {
  return <ul className="space-y-4 text-base">
    {items.map((clause, index) => <li key={index}>
      {clause.sourceUrl ? <a className="font-medium underline underline-offset-4" href={clause.sourceUrl} target="_blank" rel="noreferrer">
        {clause.section ?? '官方条款'}{clause.page ? ` · 第 ${clause.page} 页` : ''}
      </a> : <span className="font-medium">{clause.section}</span>}
      <p className="mt-1 leading-7 text-ink-2">{clause.summary}</p>
    </li>)}
  </ul>;
}

const CLAUSE_NUMBER = /^(?:[一二三四五六七八九十百]+[、，,.]\s*)+/;

const SCORE_PATTERN = /(\d+(?:\.\d+)?(?:\s*[、,，和与及]\s*\d+(?:\.\d+)?)*\s*分)/g;

/** 细则里的分值写在摘要正文里，这里把「N 分」单独拎出来强调。 */
function RuleSummary({ text }: { text: string }) {
  return <p className="mt-1 text-sm leading-6 text-ink-2">
    {text.split(SCORE_PATTERN).map((part, index) => index % 2 === 1
      ? <span key={index} className="text-base font-medium" style={{ color: 'var(--competition)' }}>{part}</span>
      : part)}
  </p>;
}

function PolicyRewards({ policy, showSource = true }: { policy: PolicyRecord; showSource?: boolean }) {
  const [query, setQuery] = useState('');
  const cspClause = policy.clauses?.find((clause) => /CSP/i.test(clause.section ?? ''));
  // CSP 也是普通加分条目，排在 A 类前面
  const cspEntry = cspClause ? {
    code: 'CSP',
    name: (cspClause.section ?? 'CSP 成绩').replace(CLAUSE_NUMBER, '').trim() || 'CSP 成绩',
    summary: cspClause.summary ?? '',
  } : null;
  const rules = cspEntry ? [cspEntry, ...(policy.rewardRules ?? [])] : (policy.rewardRules ?? []);
  const key = query.normalize('NFKC').trim().toLowerCase();
  const visible = rules.filter(({ name, code }) => `${code} ${name}`.normalize('NFKC').toLowerCase().includes(key));
  return <div className="space-y-6 text-base">
    {showSource && policy.rewardSource?.sourceUrl ? <a className="text-base font-medium underline underline-offset-4" href={policy.rewardSource.sourceUrl} target="_blank" rel="noreferrer">
      {policy.rewardSource.section ?? '奖励加分细则'}
    </a> : null}
    {rules.length > 8 ? <Input type="search" aria-label="搜索加分项目" placeholder="输入赛事名称或项目编号"
      className="h-12 border-line-strong bg-paper px-3 text-base" value={query}
      onChange={(event) => setQuery(event.target.value)} /> : null}
    {rules.length ? <>
      {visible.length ? <ul aria-label="奖励加分条目" className="max-h-[min(62dvh,44rem)] divide-y overflow-y-auto pr-2">
        {/* 编号列按 B14-1 这类较长编号留宽，避免窄屏下和赛事名互相挤压 */}
        {visible.map((rule) => <li key={rule.code} className="grid grid-cols-[4rem_minmax(0,1fr)] items-start gap-x-2 py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-x-5 sm:py-5">
          <span className="wrap-anywhere text-base leading-6 font-medium tabular text-ink sm:text-[20px] sm:leading-7">{rule.code}</span>
          <div><h3 className="text-base font-medium">{rule.name}</h3><RuleSummary text={rule.summary} /></div>
        </li>)}
      </ul> : <p role="status">未找到符合条件的加分项目。</p>}
    </> : null}
  </div>;
}

export function RecommendationPage() {
  const { api, account } = useApp();
  const { record } = useProfile();
  const [year, setYear] = useState<string>();
  const [selected, setSelected] = useState('');
  const cohort = record ? selected || String(record.targetCohort) : '';
  const scope = JSON.stringify([account?.id, record?.college, record?.major, cohort]);
  const rec = useResource<RecommendationData>(api, cohort ? `/recommendation?${new URLSearchParams({ cohort })}` : null, scope);
  const published = rec.data?.policies.find((policy) => policy.status === 'published');
  const reference = published?.cohort && published.cohort < Number(cohort);
  const hasRewards = Boolean(published && (published.rewardSource || published.rewardRules?.length
    || published.clauses?.some((clause) => /CSP/i.test(clause.section ?? ''))));
  return <div className="space-y-6">
    <header className="titled-subnav-header">
      <h1 className="h2 flex items-center gap-3">
        <span aria-hidden className="w-1.5 self-stretch min-h-10" style={{ backgroundColor: 'var(--academic)' }} />学业
      </h1>
      <SubNav group="academic" />
    </header>
    <section className="border border-line bg-card px-4 py-4">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); setSelected(year ?? cohort); }}>
        <Label className="flex min-w-0 flex-col items-start gap-1.5 max-sm:flex-1">查询届别
          <Input className="sm:w-36" type="number" inputMode="numeric" min={1900} max={9999} required value={year ?? cohort}
            onChange={(event) => setYear(event.target.value)} />
        </Label>
        <Button>查询规则</Button>
      </form>
    </section>
    {rec.loading ? <p role="status">正在查询推免认定…</p> : null}
    {rec.error ? <p role="alert">{rec.error} <Button size="sm" onClick={rec.reload}>重试</Button></p> : null}
    {rec.data ? <>
      {reference ? <p className="meta-zh">{rec.data.cohort} 届暂参照 {published?.cohort} 届细则，以本届正式公告为准。</p> : null}
      <SectionCard title="竞赛与奖励加分" accent="academic" headerClassName="mb-2"
        actions={published?.rewardSource?.sourceUrl ? <a
          className="max-w-[20rem] text-right text-sm font-medium leading-5 text-ink-2 underline-offset-4 hover:underline"
          href={published.rewardSource.sourceUrl} target="_blank" rel="noreferrer">
          {published.rewardSource.section ?? '奖励加分细则'}
        </a> : undefined}>
        {hasRewards && published ? <PolicyRewards key={published.id} policy={published} showSource={false} /> : null}
        {rec.data.items.length ? <RecognitionRules names items={rec.data.items} /> : null}
        {!hasRewards && !rec.data.items.length ? <p className="text-sm">暂无适用的认定条款，具体加分请以学院公告为准。</p> : null}
      </SectionCard>
      {rec.data.historicalPolicies?.length ? <SectionCard title="往届规则" accent="academic">
        <div className="space-y-3">
          {rec.data.historicalPolicies.map((policy) => <details className="border border-line" key={policy.id}>
            <DisclosureSummary>{policy.cohort} 届历史参考</DisclosureSummary>
            <div className="space-y-5 border-t border-line p-4">
              <PolicyClauses items={policy.clauses} />
              <PolicyRewards policy={policy} />
            </div>
          </details>)}
        </div>
      </SectionCard> : null}
    </> : null}
  </div>;
}
