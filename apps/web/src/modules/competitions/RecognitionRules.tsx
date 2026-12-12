import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Recognition } from '@/app/competition-data';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const statuses = { listed: '规则列明', applicable: '满足条件可申请', excluded: '规则明确排除', unverified: '待核实' };

/** 奖励加分编号：B14、B14-1，以及土木这类纯数字 1、15-1、1-10-2（附录号-行号-同行序号）。 */
const CLAUSE_NUMBER = /^(?:[A-Za-z]{1,2}\d{1,3}|\d{1,3})(?:-\d{1,3}){0,2}$/;

/** 从「计算机学院奖励加分表 · B14-1」里取「·」后的编号；不是编号就不显示，不猜。 */
export function clauseNumber(section?: string): string | null {
  if (!section) return null;
  const parts = section.normalize('NFKC').split(/[·•‧∙・]/);
  if (parts.length < 2) return null;
  const tail = parts[parts.length - 1].replace(/\s+/g, '');
  return CLAUSE_NUMBER.test(tail) ? tail : null;
}

/** 每条规则默认只留结论一行；条件、互斥、原文和来源收进展开区，10 条规则不再独占数屏。 */
export function RecognitionRules({ items, names = false }: { items: Recognition[]; names?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  return <ul className="divide-y">{items.map((rule) => {
    const key = `${rule.competitionId}:${rule.id}`;
    const facts = [
      rule.track ? `赛道 ${rule.track}` : null,
      rule.memberOrder ? `顺位 ${rule.memberOrder}` : null,
      rule.score !== undefined ? `认定 ${rule.score} 分` : null,
      rule.cap !== undefined ? `上限 ${rule.cap} 分` : null,
      rule.majors?.length ? `专业 ${rule.majors.join('、')}` : null,
    ].filter(Boolean);
    const detail = Boolean(rule.conditions?.length || rule.mutuallyExclusiveWith?.length || rule.clause?.quote || rule.clause?.sourceUrl);
    const code = clauseNumber(rule.clause?.section);
    const expanded = open === key;
    return <li key={key} className="py-3.5 text-base">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {names ? <strong className="text-base font-medium">{rule.competitionName}</strong> : null}
        {/* 徽标和编号绑成一组：窄屏时整组换行，编号不会把赛事名挤成两行 */}
        <span className="inline-flex shrink-0 items-center gap-2">
          <Badge variant="outline">{statuses[rule.status]}</Badge>
          {code ? <span className="font-mono text-xs font-medium tabular text-ink-2">{code}</span> : null}
        </span>
        {rule.reference ? <span className="meta-zh">参考 {rule.cohort} 届细则</span>
          : rule.historical ? <span className="meta-zh">{rule.cohort} 届历史参考</span>
          : names ? null : <span>{rule.cohort} 届</span>}
        {rule.awardLevel ? <span>{rule.awardLevel}</span> : null}
        {facts.length ? <span className="text-sm text-ink-2">{facts.join(' · ')}</span> : null}
        {detail ? <Button type="button" size="sm" variant="ghost" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : key)}
          className="ml-auto">
          {expanded ? '收起' : '条件与来源'}
          <ChevronDown aria-hidden className={`size-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </Button> : null}
      </div>
      {expanded ? <div className="mt-2 space-y-2">
        {rule.conditions?.length ? <ul className="list-disc space-y-1 pl-4">{rule.conditions.map((condition) => <li key={condition}>{condition}</li>)}</ul> : null}
        {rule.mutuallyExclusiveWith?.length ? <p className="text-muted-foreground">互斥条款：{rule.mutuallyExclusiveWith.join('、')}</p> : null}
        {rule.clause?.quote ? <blockquote className="border-l-2 border-line-strong pl-3 text-ink-2">{rule.clause.quote}</blockquote> : null}
        {rule.clause?.sourceUrl ? <a className="inline-block underline underline-offset-4" href={rule.clause.sourceUrl} target="_blank" rel="noreferrer">
          {rule.clause.section || '查看规则条款'}{rule.clause.page ? ` · 第 ${rule.clause.page} 页` : ''}
        </a> : null}
      </div> : null}
    </li>;
  })}</ul>;
}
