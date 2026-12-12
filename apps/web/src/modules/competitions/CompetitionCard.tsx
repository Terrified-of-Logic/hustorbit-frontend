import { cn } from 'cn';
import { ExternalLink } from 'lucide-react';
import type { RankedCompetition } from '@hustorbit/rules';
import { ScoreRing } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CurrentPlan, PlanButton, type EventPlan } from './CompetitionPlan';
import { canPrepare, countdown, countdownClass, eligibilityLabel, isOpen, levelVariant, recognitionLabel, teamLabel } from './labels';

interface Props {
  item: RankedCompetition;
  plan: EventPlan;
  personalized: boolean;
  onOpen: (trigger: HTMLButtonElement) => void;
}

export function CompetitionCard({ item, plan, personalized, onOpen }: Props) {
  const { competition, fit, status, eligible, reason } = item;
  const meta = [competition.category, competition.organizer].filter(Boolean).join(' · ');
  const ready = canPrepare(item);
  const deadline = competition.registrationEnd;
  return (
    <Card size="sm" style={{ borderTop: '2px solid var(--competition)' }}
      className={cn('@container/competition motion-safe:transition-transform motion-safe:duration-200 md:motion-safe:hover:-translate-y-0.5',
        !ready && !plan?.inPlan && 'md:opacity-70')}>
      <CardHeader>
        <CardTitle className="min-w-0 text-base leading-snug group-data-[size=sm]/card:text-base md:group-data-[size=sm]/card:text-[20px]">
          <h3>{competition.name}</h3>
        </CardTitle>
        <CardDescription className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span className={cn('font-semibold', countdownClass(status))}>{countdown(item)}</span>
            {deadline ? <time dateTime={deadline} className="tabular text-ink-2">{status === 'upcoming' || status === 'unannounced' ? '截止 ' : ''}{deadline}</time>
              : competition.registrationStart ? <time dateTime={competition.registrationStart}>{competition.registrationStart} 开始 · 截止待公布</time>
              : isOpen(item) ? <span>截止日期待公布</span> : null}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={levelVariant(competition.level)}>{competition.level || '级别待核实'}</Badge>
            <Badge variant="secondary">{teamLabel(competition)}</Badge>
            <Badge variant="outline">{recognitionLabel(competition)}</Badge>
          </div>
          {meta ? <span className="hidden min-w-0 wrap-anywhere md:block">{meta}</span> : null}
        </CardDescription>
        {personalized && fit !== null ? <CardAction className="hidden text-center md:block">
          <ScoreRing value={fit} accent="competition" stroke={6} valueFontSize={20} label={`适合度 ${fit} 分`} />
          <span aria-hidden className="text-sm text-ink-2">适合度</span>
        </CardAction> : null}
      </CardHeader>
      <CardContent className="mt-auto space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {personalized && fit !== null ? <span className="font-medium text-competition-ink md:hidden">适合度 {fit} 分</span> : null}
          <span className={eligible === false ? 'font-medium text-destructive' : 'text-ink-2'}>{eligibilityLabel(eligible)}</span>
          {plan?.inPlan ? <Badge variant="secondary">已在计划中</Badge> : null}
        </div>
        {personalized && reason ? <p className="text-sm wrap-anywhere text-ink-2 max-md:line-clamp-2">{reason}</p> : null}
        {plan?.feedback}
        {plan?.inPlan || (isOpen(item) && ready && competition.entryUrl) ? <div className="flex flex-wrap items-center justify-between gap-x-3">
          {plan?.inPlan ? <CurrentPlan id={competition.id} /> : null}
          {isOpen(item) && ready && competition.entryUrl ? <a className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-competition-ink underline underline-offset-4 md:min-h-8"
            href={competition.entryUrl} target="_blank" rel="noopener noreferrer">
            {eligible === null ? '官网核实资格' : '官方报名入口'} <ExternalLink aria-hidden className="size-4" />
          </a> : null}
        </div> : null}
        <div className="flex flex-wrap justify-end gap-2 border-t border-line/45 pt-2 @min-[32rem]/competition:border-0">
          <Button variant="outline" size="sm" className="min-w-0 whitespace-normal max-md:h-auto max-md:min-h-11" aria-haspopup="dialog"
            onClick={(event) => onOpen(event.currentTarget)}>
            {eligible === false ? '查看资格' : status === 'closed' ? '查看往届' : '查看详情'}
          </Button>
          {plan && (ready || plan.inPlan) ? <PlanButton small plan={plan} /> : null}
        </div>
      </CardContent>
    </Card>
  );
}
