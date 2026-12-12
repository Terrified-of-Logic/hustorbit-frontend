import type { Competition, CompetitionRanking, Grade, CompetitionLevel } from '@hustorbit/rules';

export interface PublishedCompetition {
  id: string;
  name: string;
  edition: number;
  recognized?: boolean;
  recognitionReference?: boolean;
  status: 'open' | 'upcoming' | 'unannounced' | 'closed';
  level: CompetitionLevel;
  category: string;
  organizer: string;
  registrationStart: string | null;
  registrationEnd: string | null;
  eventStart: string | null;
  eventEnd: string | null;
  eligibleGrades: Grade[];
  direction: string[];
  prepWeeks?: number;
  crawledAt: string;
  entryUrl?: string;
  teamMode: 'solo' | 'team' | 'both';
  teamModeKnown: boolean;
  /** 服务端共享排序的结果；关闭个性化或公开浏览时没有这些字段。 */
  eligible?: boolean;
  fit?: number;
  fitCoverage?: number;
  reason?: string;
  unknowns?: string[];
}

export interface CompetitionDetails extends PublishedCompetition {
  description: string;
  eligibility: string;
  nodes: { label: string; date: string | null; sourceId: string }[];
  sources: { id: string; title: string; publisher: string; url: string; verifiedAt: string }[];
  results: { edition: number; award: string; track?: string; team?: string; url: string }[];
}

export function competitionFromAPI(item: PublishedCompetition): Competition {
  return {
    ...item,
    registrationStart: item.registrationStart ?? '',
    registrationEnd: item.registrationEnd ?? '',
    eventStart: item.eventStart ?? '',
    eventEnd: item.eventEnd ?? '',
    prepWeeks: item.prepWeeks ?? 0,
    tags: item.direction,
  };
}

/** 服务端给出的排序结果；没有个性化时返回 undefined。 */
export function rankingFromAPI(item: PublishedCompetition): CompetitionRanking | undefined {
  if (item.fit === undefined) return undefined;
  return { eligible: item.eligible ?? null, fit: item.fit, fitCoverage: item.fitCoverage, reason: item.reason ?? '', unknowns: item.unknowns ?? [] };
}

export interface Recognition {
  id: string;
  competitionId: string;
  competitionName: string;
  college: string;
  majors?: string[];
  cohort: number;
  status: 'listed' | 'applicable' | 'excluded' | 'unverified';
  track?: string;
  awardLevel?: string;
  memberOrder?: string;
  conditions?: string[];
  mutuallyExclusiveWith?: string[];
  score?: number;
  cap?: number;
  historical: boolean;
  reference?: boolean;
  clause?: { sourceUrl?: string; section?: string; page?: number; quote?: string };
}

export interface CompetitionList {
  asOf: string;
  groups: { status: PublishedCompetition['status']; label: string; items: PublishedCompetition[] }[];
  nextCursor: string | null;
}
