import { DisclosureSummary } from '@/components/common';
import { ExternalLink } from 'lucide-react';
import type { RankedCompetition } from '@hustorbit/rules';
import { Link } from 'react-router';
import { request } from '@/app/api';
import type { CompetitionDetails, Recognition } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useProfile } from '@/app/store';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { countdown, countdownClass } from './labels';

import { RecognitionRules } from './RecognitionRules';

interface Props {
  item: RankedCompetition | null;
  open: boolean;
  inPlan: boolean;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  onToggle: () => void;
}

export function CompetitionDetail({ item, open, inPlan, onClose, onCloseAutoFocus, onToggle }: Props) {
  const { account, api, personalization, recommendationScope } = useApp();
  const { record } = useProfile();
  const competition = item?.competition;
  const id = open && competition ? encodeURIComponent(competition.id) : null;
  const detail = useResource<CompetitionDetails>(account ? api : request, id ? `${account ? '' : '/content'}/competitions/${id}` : null, recommendationScope);
  const query = record && new URLSearchParams({ college: record.college, major: record.major, cohort: String(record.targetCohort) });
  const recognitions = useResource<{ items: Recognition[] }>(api,
    id && query && account ? `/competitions/${id}/recognitions?${query}` : null, account?.id);

  return (
    <Sheet open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <SheetContent side="right" onCloseAutoFocus={onCloseAutoFocus} className="w-full! max-w-[520px]! gap-0 p-0">
        {item && competition ? <>
          <SheetHeader className="shrink-0 border-b pr-14">
            <SheetTitle>{competition.name}</SheetTitle>
            <SheetDescription>{[competition.level, competition.category, competition.organizer].filter(Boolean).join(' · ')}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4" data-reveal>
            {/* 首屏只放「什么时候截止 + 去哪报」；之前倒计时和报名时间重复两遍，官方入口排在 badge 后面。 */}
            <div className="space-y-2">
              <p className={`text-sm font-medium ${countdownClass(item.status)}`}>{countdown(item)}</p>
              <p className="text-sm text-muted-foreground">报名 {competition.registrationStart || '待公布'} 至 {competition.registrationEnd || '待公布'}</p>
              {competition.entryUrl ? <Button variant="outline" asChild>
                <a href={competition.entryUrl} target="_blank" rel="noreferrer">官方报名入口 <ExternalLink className="size-3" /></a>
              </Button> : null}
            </div>

            {personalization && item.fit !== null ? <section className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-medium">适合度 {item.fit} 分</h3>
                {item.fitCoverage != null ? <span className="text-sm text-muted-foreground">评分依据覆盖 {item.fitCoverage}%</span> : null}
              </div>
              {item.reason ? <p className="text-sm text-ink-2">{item.reason}</p> : null}
              {item.fitCoverage != null ? <details className="text-sm text-muted-foreground">
                <DisclosureSummary>分数怎么算？</DisclosureSummary>
                <p className="mt-1">综合兴趣、专业、相关经历、推免认定、组队偏好和备赛时间。课程和成绩仅在分别授权后使用。</p>
                <p className="mt-1">覆盖率是有依据的项目所占的权重。缺失项不计分，依据越少，分数越接近 50 分。适合度不代表获奖概率。</p>
              </details> : null}
            </section> : null}

            {item.unknowns.length > 0 ? <details className="space-y-1">
              <DisclosureSummary>赛事信息待核实</DisclosureSummary>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {item.unknowns.map((unknown) => <li key={unknown}>{unknown}</li>)}
              </ul>
            </details> : null}

            {/* 学生最需要核实的是学院认定，放在描述之前；之前在 Sheet 最底部，中间隔三四屏。 */}
            {record ? <section className="space-y-2 text-sm">
              <h3 className="font-medium">学院认定 · {record.targetCohort} 届</h3>
              {recognitions.loading ? <p role="status">正在查询…</p> : recognitions.error ? <p role="alert">{recognitions.error} <Button size="sm" variant="outline" onClick={recognitions.reload}>重试</Button></p> :
                recognitions.data?.items.length ? <RecognitionRules items={recognitions.data.items} /> : <p className="text-muted-foreground">暂无适用于该专业和届别的公开认定条目</p>}
            </section> : null}

            {detail.loading ? <p role="status">正在读取详情…</p> : null}
            {detail.error ? <p role="alert">{detail.error} <Button size="sm" onClick={detail.reload}>重试</Button></p> : null}
            {detail.data ? <>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">官方节点</h3>
                {detail.data.nodes.length ? <ul className="space-y-1 text-sm">{detail.data.nodes.map((node, index) =>
                  <li key={index}>{node.label} · {node.date ?? '待公布'}</li>)}</ul> : <p className="text-sm text-muted-foreground">暂无已公布节点</p>}
              </section>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">往届华科战绩</h3>
                {detail.data.results.length ? <ul className="space-y-1 text-sm">{detail.data.results.map((result, index) => {
                  const fields = [`${result.edition} 年`, result.award, result.track, result.team].filter(Boolean);
                  return <li key={index}>{result.url ? <a className="underline" href={result.url} target="_blank" rel="noreferrer">{fields.join(' · ')}</a> : <span>{fields.join(' · ')}</span>}</li>;
                })}</ul> : <p className="text-sm text-muted-foreground">暂无核验记录</p>}
              </section>
              <details className="space-y-2">
                <DisclosureSummary>赛事说明与资格</DisclosureSummary>
                <p className="text-sm">{detail.data.description}</p>
                <p className="text-sm">参赛资格：{detail.data.eligibility || '以官方公告为准'}</p>
              </details>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">官方来源</h3>
                <ul className="space-y-1 text-sm">{detail.data.sources.map((source) =>
                  <li key={source.id}><a className="underline underline-offset-2" href={source.url} target="_blank" rel="noreferrer">
                    {source.title}
                  </a> <span className="text-muted-foreground">核验于 {source.verifiedAt}</span></li>)}</ul>
              </section>
            </> : null}
          </div>
          <SheetFooter className="shrink-0 border-t sm:flex-row sm:justify-end">
            {account ? <>
              <Button variant="outline" asChild><Link to={`/app/teams?competition=${encodeURIComponent(competition.id)}`}>找队友</Link></Button>
              <Button variant={inPlan ? 'outline' : 'default'} aria-pressed={inPlan} onClick={onToggle}>{inPlan ? '移出计划' : '加入计划'}</Button>
            </> : <Button asChild><Link to="/auth">登录保存计划</Link></Button>}
          </SheetFooter>
        </> : null}
      </SheetContent>
    </Sheet>
  );
}
