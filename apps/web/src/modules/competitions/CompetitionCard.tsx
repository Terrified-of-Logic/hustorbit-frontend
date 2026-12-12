import { cn } from 'cn';
import type { RankedCompetition } from '@hustorbit/rules';
import { ScoreRing } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { countdown, countdownClass, levelVariant } from './labels';

interface Props {
  item: RankedCompetition;
  inPlan: boolean;
  /** 已截止的卡片置灰 */
  muted?: boolean;
  personalized: boolean;
  canSave: boolean;
  saving: boolean;
  onToggle: () => void;
  onOpen: (trigger: HTMLButtonElement) => void;
}

export function CompetitionCard({ item, inPlan, muted = false, personalized, canSave, saving, onToggle, onOpen }: Props) {
  const { competition, fit, status, eligible, reason } = item;
  const meta = [competition.category, competition.organizer].filter(Boolean).join(' · ');
  return (
    <Card
      size="sm"
      style={{ borderTop: '2px solid var(--competition)' }}
      className={cn(
        '@container/competition motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-0.5',
        (muted || eligible === false) && 'opacity-60',
      )}
    >
      <CardHeader>
        <CardTitle className="text-[20px] leading-snug group-data-[size=sm]/card:text-[20px]">{competition.name}</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge variant={levelVariant(competition.level)}>{competition.level}</Badge>
          {competition.recognized ? <Badge variant="outline">{competition.recognitionReference ? '往届加分参考' : '加分细则列明'}</Badge> : null}
          {meta ? <span className="min-w-0 wrap-anywhere">{meta}</span> : null}
        </CardDescription>
        {personalized && fit !== null ? <CardAction>
          <ScoreRing value={fit} accent="competition" stroke={6} valueFontSize={20} label={`适合度 ${fit} 分`} />
        </CardAction> : null}
      </CardHeader>
      <CardContent className="mt-auto grid items-end gap-4 @min-[32rem]/competition:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className={cn('font-medium', countdownClass(status))}>{countdown(item)}</span>
            {eligible === false ? <Badge variant="outline">不符合报名条件</Badge> : null}
          </div>
          {personalized && reason ? <p className="text-sm text-ink-2">{reason}</p> : null}

        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-line/45 pt-2 @min-[32rem]/competition:border-0 @min-[32rem]/competition:pt-0">
          <Button variant="outline" size="sm" onClick={(event) => onOpen(event.currentTarget)}>
            查看详情
          </Button>
          {canSave ? <Button size="sm" disabled={saving} variant={inPlan ? 'outline' : 'default'} aria-pressed={inPlan} onClick={onToggle}>
            {inPlan ? '移出计划' : '加入计划'}
          </Button> : null}
        </div>
      </CardContent>
    </Card>
  );
}
