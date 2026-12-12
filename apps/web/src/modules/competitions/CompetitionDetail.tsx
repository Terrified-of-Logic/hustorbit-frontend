import { DisclosureSummary } from '@/components/common';
import { ExternalLink } from 'lucide-react';
import { presentCompetition, type RankedCompetition } from '@hustorbit/rules';
import { Link } from 'react-router';
import { request } from '@/app/api';
import { competitionFromAPI, rankingFromAPI, type CompetitionDetails, type Recognition } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useProfile } from '@/app/store';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { canPrepare, countdown, countdownClass, eligibilityLabel, isOpen, recognitionLabel, teamLabel } from './labels';
import { CurrentPlan, PlanButton, type EventPlan } from './CompetitionPlan';

import { RecognitionRules } from './RecognitionRules';

interface Props {
  requestedId: string | null;
  summary?: RankedCompetition;
  today: string;
  plan: EventPlan;
  planError?: string;
  reloadPlan: () => void;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

export function CompetitionDetail({ requestedId, summary, today, plan, planError, reloadPlan, onClose, onCloseAutoFocus }: Props) {
  const { account, api, personalization, recommendationScope } = useApp();
  const { record } = useProfile();
  const id = requestedId && encodeURIComponent(requestedId);
  const detail = useResource<CompetitionDetails>(account ? api : request, id ? `${account ? '' : '/content'}/competitions/${id}` : null, recommendationScope);
  const item = detail.data ? presentCompetition(competitionFromAPI(detail.data), today, rankingFromAPI(detail.data)) : summary;
  const competition = item?.competition;
  const query = record && new URLSearchParams({ college: record.college, major: record.major, cohort: String(record.targetCohort) });
  const recognitions = useResource<{ items: Recognition[] }>(api,
    id && query && account ? `/competitions/${id}/recognitions?${query}` : null, recommendationScope);
  const ready = item && canPrepare(item);
  const needsTeam = ready && (!competition?.teamModeKnown || competition.teamMode !== 'solo');
  const registration = item && ready && isOpen(item) && plan?.inPlan && competition?.entryUrl;
  const progress = detail.error ? <p role="alert">{detail.error} <Button variant="outline" onClick={detail.reload}>重试</Button></p>
    : detail.loading ? <p role="status">正在读取详情…</p> : null;

  return (
    <Sheet open={Boolean(requestedId)} onOpenChange={(value) => { if (!value) onClose(); }}>
      <SheetContent side="right" onCloseAutoFocus={onCloseAutoFocus} className="w-full! max-w-[520px]! gap-0 p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus({ preventScroll: true });
        }}>
        {item && competition ? <>
          <div key={competition.id} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-reveal>
            <SheetHeader className="sticky top-0 z-10 border-b bg-card pr-14 max-[480px]:py-3">
              <SheetTitle className="leading-snug">{competition.name}</SheetTitle>
              <SheetDescription>{[competition.level, teamLabel(competition), recognitionLabel(competition)].join(' · ')}</SheetDescription>
            </SheetHeader>
            <div className="space-y-5 p-4">
            <div className="space-y-2">
              <p className={`font-semibold ${countdownClass(item.status)}`}>{countdown(item)}</p>
              <p className="text-sm tabular text-ink-2">报名 {competition.registrationStart || '待公布'} 至 {competition.registrationEnd || '待公布'}</p>
              <p className={item.eligible === false ? 'font-medium text-destructive' : 'text-ink'}>{eligibilityLabel(item.eligible)}</p>
              {detail.data?.eligibility ? <p className="text-sm text-ink-2">参赛资格：{detail.data.eligibility}</p> : null}
              {registration ? null : competition.entryUrl ? <Button variant="outline" asChild className="h-auto min-h-11 max-w-full whitespace-normal">
                <a href={competition.entryUrl} target="_blank" rel="noopener noreferrer">
                  {ready && isOpen(item) ? item.eligible === null ? '前往官网核实资格' : '官方报名入口' : '查看官方信息'}
                  <ExternalLink aria-hidden className="size-4" />
                </a>
              </Button> : ready && isOpen(item) ? <p className="text-sm text-ink-2">暂未收录报名入口，请以官方通知为准。</p> : null}
              {account ? <div className="flex flex-wrap items-center gap-2">
                {needsTeam ? <Button variant="outline" asChild><Link to={`/app/teams?competition=${id}`}>找队友</Link></Button> : null}
                <Button variant="outline" asChild><Link to="/app/chat" state={{ prompt: `请帮我分析「${competition.name}」：${countdown(item)}，报名截止日期${competition.registrationEnd || '待公布'}，${teamLabel(competition)}，${eligibilityLabel(item.eligible)}。${ready ? '需要核实哪些资格和加分条件？怎样安排备赛？' : '如何核对参赛要求并为下一届做准备？'}` }}>问星伴</Link></Button>
              </div> : null}
              <p className="text-sm text-ink-2">{[competition.category, competition.organizer].filter(Boolean).join(' · ')}</p>
            </div>
            {progress}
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
                <DisclosureSummary>赛事说明</DisclosureSummary>
                <p className="text-sm">{detail.data.description}</p>
              </details>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">官方来源</h3>
                <ul className="space-y-1 text-sm">{detail.data.sources.map((source) =>
                  <li key={source.id}><a className="inline-block py-3 underline underline-offset-2" href={source.url} target="_blank" rel="noreferrer">
                    {source.title}
                  </a> <span className="text-muted-foreground">核验于 {source.verifiedAt}</span></li>)}</ul>
              </section>
              {registration && plan ? <div className="flex items-center justify-between border-t pt-2">
                <span className="text-ink-2">已在备战计划中</span><PlanButton plan={plan} />
              </div> : null}
            </> : null}
            </div>
          </div>
          {ready || plan?.inPlan || plan?.feedback || planError ? <SheetFooter className="max-h-[42dvh] shrink-0 overflow-y-auto border-t bg-card">
            {planError ? <p role="alert">计划读取失败：{planError} <Button variant="outline" onClick={reloadPlan}>刷新计划</Button></p> : null}
            {plan?.feedback ?? (ready && !plan?.inPlan ? <p className="text-sm text-ink-2">加入计划仅用于跟进比赛，不等于官方报名。</p> : null)}
            {plan ? <div className="flex flex-wrap items-center justify-between gap-2">
              {plan.inPlan ? <CurrentPlan id={competition.id} /> : null}
              {registration ? <Button asChild className="min-h-12 flex-1">
                <a href={registration} target="_blank" rel="noopener noreferrer">{item.eligible === null ? '官网核实资格' : '前往官方报名'} <ExternalLink aria-hidden /></a>
              </Button> : ready || plan.inPlan ? <PlanButton plan={plan} /> : null}
            </div> : ready ? <Button asChild><Link to="/auth" state={{ returnTo: `/app/competitions?detail=${encodeURIComponent(competition.id)}&view=all` }}>登录保存计划</Link></Button> : null}
          </SheetFooter> : null}
        </> : <>
          <SheetHeader className="pr-14"><SheetTitle>比赛详情</SheetTitle><SheetDescription>赛事信息与报名条件</SheetDescription></SheetHeader>
          <div className="p-4">{progress}</div>
        </>}
      </SheetContent>
    </Sheet>
  );
}
