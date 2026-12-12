import type { Competition, CompetitionLevel, CompetitionStatus, RankedCompetition } from '@hustorbit/rules';

export const LEVELS = ['全部', '国际级', '国家级', '省级', '校级', '未识别'] as const;

export type LevelFilter = (typeof LEVELS)[number];

export function levelVariant(level: CompetitionLevel): 'default' | 'secondary' | 'outline' {
  if (level === '国际级' || level === '国家级') return 'default';
  return level === '省级' ? 'secondary' : 'outline';
}

export function isOpen(item: RankedCompetition): boolean {
  return item.status === 'open' || item.status === 'closing';
}

export function teamLabel(competition: Competition) {
  if (!competition.teamModeKnown || !competition.teamMode) return '组队方式待核实';
  return { solo: '个人', team: '组队', both: '个人或组队' }[competition.teamMode];
}

export function recognitionLabel(competition: Competition) {
  if (!competition.recognized) return '加分待核实';
  return competition.recognitionReference ? '往届加分参考' : '加分细则列明';
}

export function eligibilityLabel(eligible: RankedCompetition['eligible']) {
  if (eligible === false) return '不符合报名条件';
  return eligible === null ? '报名资格待核实' : '符合已知报名条件';
}

export function canPrepare(item: RankedCompetition) {
  return item.status !== 'closed' && item.eligible !== false;
}

export function countdown(item: RankedCompetition): string {
  if (item.status === 'upcoming') return item.daysToOpen > 0 ? `${item.daysToOpen} 天后开放报名` : '报名尚未开放';
  if (item.status === 'unannounced') return '报名时间待公布';
  if (item.status === 'closed') return '已截止';
  if (!item.competition.registrationEnd) return '报名中';
  return item.daysToDeadline === 0 ? '今天截止' : `还有 ${item.daysToDeadline} 天截止`;
}

/** 一周内截止的标红，已截止的用灰字。 */
export function countdownClass(status: CompetitionStatus): string {
  if (status === 'closing') return 'text-destructive';
  return status === 'closed' ? 'text-muted-foreground' : 'text-competition';
}
