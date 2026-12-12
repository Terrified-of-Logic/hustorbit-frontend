import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { PolicyClause, PolicyRecord } from '@/app/academic-data';
import type { Recognition } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useProfile } from '@/app/store';
import { DisclosureSummary, SectionCard } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RecognitionRules, clauseNumber } from '@/modules/competitions/RecognitionRules';
import { WeightedAnalysisCard } from './WeightedAnalysis';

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

const STATUS_LABELS: Record<string, string> = {
  listed: '规则列明',
  applicable: '满足条件可申请',
  excluded: '规则明确排除',
  unverified: '待核实',
};

interface MergedRule { code: string; name: string; summary: string; item?: Recognition }

/**
 * 细则条目和按赛事聚合的认定结果合成一张表：编号对得上的并成一行，
 * 编号对不上的赛事追加在末尾，避免同一页出现两种样式的两份清单。
 */
function PolicyRewards({ policy, items = [], showSource = true }: { policy: PolicyRecord; items?: Recognition[]; showSource?: boolean }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const cspClause = policy.clauses?.find((clause) => /CSP/i.test(clause.section ?? ''));
  // CSP 也是普通加分条目，排在 A 类前面
  const cspEntry = cspClause ? {
    code: 'CSP',
    name: (cspClause.section ?? 'CSP 成绩').replace(CLAUSE_NUMBER, '').trim() || 'CSP 成绩',
    summary: cspClause.summary ?? '',
  } : null;
  const rules = cspEntry ? [cspEntry, ...(policy.rewardRules ?? [])] : (policy.rewardRules ?? []);

  const itemsByCode = new Map<string, Recognition>();
  for (const item of items) {
    const code = clauseNumber(item.clause?.section);
    if (code && !itemsByCode.has(code)) itemsByCode.set(code, item);
  }
  const ruleCodes = new Set(rules.map(({ code }) => code));
  const merged: MergedRule[] = rules.map((rule) => ({ ...rule, item: itemsByCode.get(rule.code) }));
  for (const item of items) {
    const code = clauseNumber(item.clause?.section);
    if (code && ruleCodes.has(code)) continue;
    merged.push({ code: code ?? '', name: item.competitionName, summary: item.clause?.quote ?? '', item });
  }

  const key = query.normalize('NFKC').trim().toLowerCase();
  const visible = merged.filter(({ name, code }) => `${code} ${name}`.normalize('NFKC').toLowerCase().includes(key));

  return <div className="space-y-6 text-base">
    {showSource && policy.rewardSource?.sourceUrl ? <a className="text-base font-medium underline underline-offset-4" href={policy.rewardSource.sourceUrl} target="_blank" rel="noreferrer">
      {policy.rewardSource.section ?? '奖励加分细则'}
    </a> : null}
    {merged.length > 8 ? <Input type="search" aria-label="搜索加分项目" placeholder="输入赛事名称或项目编号"
      className="h-12 border-line-strong bg-paper px-3 text-base" value={query}
      onChange={(event) => setQuery(event.target.value)} /> : null}
    {merged.length ? <>
      {visible.length ? <ul aria-label="奖励加分条目" className="max-h-[min(62dvh,44rem)] divide-y overflow-y-auto pr-2">
        {/* 编号列按 B14-1 这类较长编号留宽，避免窄屏下和赛事名互相挤压 */}
        {visible.map((rule) => {
          const item = rule.item;
          const expanded = open === rule.code;
          const detail = Boolean(item && (item.conditions?.length || item.mutuallyExclusiveWith?.length
            || item.clause?.quote || item.clause?.sourceUrl));
          return <li key={rule.code || rule.name} className="grid grid-cols-[4rem_minmax(0,1fr)] items-start gap-x-2 py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-x-5 sm:py-5">
            <span className="wrap-anywhere text-base leading-6 font-medium tabular text-ink sm:text-[20px] sm:leading-7">{rule.code}</span>
            <div>
              <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-medium">
                {rule.name}
                {item ? <Badge variant="outline">{STATUS_LABELS[item.status] ?? item.status}</Badge> : null}
                {item?.reference ? <span className="meta-zh">参考 {item.cohort} 届细则</span>
                  : item?.historical ? <span className="meta-zh">{item.cohort} 届历史参考</span> : null}
              </h3>
              {rule.summary ? <RuleSummary text={rule.summary} /> : null}
              {item && detail ? <>
                <Button type="button" size="sm" variant="ghost" className="-ml-3" aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : rule.code)}>
                  {expanded ? '收起' : '条件与来源'}
                  <ChevronDown aria-hidden className={`size-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                </Button>
                {expanded ? <div className="mt-1 space-y-2">
                  {item.conditions?.length ? <ul className="list-disc space-y-1 pl-4">{item.conditions.map((condition) => <li key={condition}>{condition}</li>)}</ul> : null}
                  {item.mutuallyExclusiveWith?.length ? <p className="text-muted-foreground">互斥条款：{item.mutuallyExclusiveWith.join('、')}</p> : null}
                  {item.clause?.quote ? <blockquote className="border-l-2 border-line-strong pl-3 text-ink-2">{item.clause.quote}</blockquote> : null}
                  {item.clause?.sourceUrl ? <a className="inline-block underline underline-offset-4" href={item.clause.sourceUrl} target="_blank" rel="noreferrer">
                    {item.clause.section || '查看规则条款'}{item.clause.page ? ` · 第 ${item.clause.page} 页` : ''}
                  </a> : null}
                </div> : null}
              </> : null}
            </div>
          </li>;
        })}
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
      {published ? <WeightedAnalysisCard
        subtitle={`${published.college ?? rec.data.college} ${published.cohort ?? rec.data.cohort} 届推免细则`}
        clauses={published.clauses ?? []} /> : null}
      <SectionCard title="竞赛与奖励加分" accent="academic" headerClassName="mb-2"
        actions={published?.rewardSource?.sourceUrl ? <a
          className="max-w-[20rem] text-right text-sm font-medium leading-5 text-ink-2 underline-offset-4 hover:underline"
          href={published.rewardSource.sourceUrl} target="_blank" rel="noreferrer">
          {published.rewardSource.section ?? '奖励加分细则'}
        </a> : undefined}>
        {hasRewards && published ? <PolicyRewards key={published.id} policy={published} items={rec.data.items} showSource={false} /> : null}
        {!hasRewards && rec.data.items.length ? <RecognitionRules names items={rec.data.items} /> : null}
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
