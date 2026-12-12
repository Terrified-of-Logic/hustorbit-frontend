import { addDays, diffDays } from './date';
import type { Competition } from './types';

export type CompetitionStatus = 'open' | 'closing' | 'upcoming' | 'unannounced' | 'closed';

/**
 * 后端共享排序给出的结果。资格、合适度、理由和待核实项都由服务端计算，
 * 前端不再自己打分；公开列表和关闭个性化时没有这些字段。
 */
export interface CompetitionRanking {
  /** 官方资格不符为 false；未核实或未个性化时为 null */
  eligible: boolean | null;
  /** 0–100 的合适度；未个性化时为 null */
  fit: number | null;
  fitCoverage?: number;
  /** 一句人话理由：先说匹配，再说冲突 */
  reason: string;
  /** 目录或画像里还没核实的部分 */
  unknowns: string[];
}

export interface RankedCompetition {
  competition: Competition;
  status: CompetitionStatus;
  eligible: boolean | null;
  fit: number | null;
  fitCoverage?: number;
  reason: string;
  unknowns: string[];
  daysToDeadline: number;
  daysToOpen: number;
}

export interface PrepNode {
  id: string;
  title: string;
  date: string;
  kind: '准备' | '组队' | '报名' | '提交' | '比赛';
  past: boolean;
  note: string;
}

export function competitionStatus(competition: Competition, today: string): CompetitionStatus {
  if (competition.status) {
    if (competition.status === 'open' && competition.registrationEnd && diffDays(competition.registrationEnd, today) <= 7) return 'closing';
    return competition.status;
  }
  if (diffDays(competition.registrationStart, today) > 0) return 'upcoming';
  if (diffDays(competition.registrationEnd, today) < 0) return 'closed';
  return diffDays(competition.registrationEnd, today) <= 7 ? 'closing' : 'open';
}

/**
 * 把一场比赛和服务端给出的排序结果整理成页面用的视图。排序本身由服务端完成，
 * 这里只补状态和倒计时；没有排序结果时只展示目录字段。
 */
export function presentCompetition(
  competition: Competition,
  today: string,
  ranking?: CompetitionRanking,
): RankedCompetition {
  return {
    competition,
    status: competitionStatus(competition, today),
    eligible: ranking?.eligible ?? null,
    fit: ranking?.fitCoverage === 0 ? null : ranking?.fit ?? null,
    fitCoverage: ranking?.fitCoverage,
    reason: ranking?.reason ?? '',
    unknowns: ranking?.unknowns ?? [],
    daysToDeadline: competition.registrationEnd ? diffDays(competition.registrationEnd, today) : 0,
    daysToOpen: competition.registrationStart ? diffDays(competition.registrationStart, today) : 0,
  };
}

/** 按报名截止日和建议备赛周数倒推备战节点。 */
export function buildPrepTimeline(competition: Competition, today: string): PrepNode[] {
  if (!competition.registrationEnd || !competition.eventStart) return [];
  const nodes: Omit<PrepNode, 'past'>[] = [
    {
      id: `${competition.id}:start`,
      title: '开始备赛',
      date: addDays(competition.registrationEnd, -competition.prepWeeks * 7),
      kind: '准备',
      note: `建议备赛 ${competition.prepWeeks} 周`,
    },
    {
      id: `${competition.id}:team`,
      title: '组队与校内选拔',
      date: addDays(competition.registrationEnd, -21),
      kind: '组队',
      note: '找队友、确认指导老师',
    },
    {
      id: `${competition.id}:register`,
      title: '报名截止',
      date: competition.registrationEnd,
      kind: '报名',
      note: `报名起止 ${competition.registrationStart} 至 ${competition.registrationEnd}`,
    },
    {
      id: `${competition.id}:submit`,
      title: '提交作品',
      date: addDays(competition.eventStart, -7),
      kind: '提交',
      note: '按赛题要求提交',
    },
    {
      id: `${competition.id}:event`,
      title: '比赛',
      date: competition.eventStart,
      kind: '比赛',
      note: `${competition.eventStart} 至 ${competition.eventEnd}`,
    },
  ];
  return nodes
    .map((node) => ({ ...node, past: diffDays(node.date, today) < 0 }))
    .sort((a, b) => diffDays(a.date, b.date));
}
