/** 参加过的比赛：记录赛事快照和获奖情况，按账号存在本机，后续可整体换成后端接口。 */
import type { Competition } from '@hustorbit/rules';

export interface ParticipatedCompetition {
  /** 赛事库 id；手动填写的用生成 id */
  id: string;
  name: string;
  edition?: number;
  level: string;
  category?: string;
  organizer?: string;
  registrationStart?: string;
  registrationEnd?: string;
  eventStart?: string;
  eventEnd?: string;
  entryUrl?: string;
  /** 获奖情况，自由文本，例如「国家级一等奖」「省级二等奖」「未获奖」 */
  award: string;
  /** 这项比赛对应的推免加分（未换算），没填就是 undefined */
  bonus?: number | null;
  addedAt: string;
}

const STORAGE_PREFIX = 'hustorbit.history:';
const uid = () => `pc-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** 老数据只有 id/name/level，读的时候补齐成新结构。 */
export function readParticipated(accountId: string | undefined): ParticipatedCompetition[] {
  if (!accountId) return [];
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + accountId);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => typeof item?.name === 'string' && item.name.trim())
      .map((item) => ({
        id: typeof item.id === 'string' && item.id ? item.id : uid(),
        name: item.name.trim(),
        edition: typeof item.edition === 'number' ? item.edition : undefined,
        level: typeof item.level === 'string' && item.level ? item.level : '未填级别',
        category: typeof item.category === 'string' ? item.category : undefined,
        organizer: typeof item.organizer === 'string' ? item.organizer : undefined,
        registrationStart: typeof item.registrationStart === 'string' ? item.registrationStart : undefined,
        registrationEnd: typeof item.registrationEnd === 'string' ? item.registrationEnd : undefined,
        eventStart: typeof item.eventStart === 'string' ? item.eventStart : undefined,
        eventEnd: typeof item.eventEnd === 'string' ? item.eventEnd : undefined,
        entryUrl: typeof item.entryUrl === 'string' ? item.entryUrl : undefined,
        award: typeof item.award === 'string' ? item.award : '',
        bonus: typeof item.bonus === 'number' ? item.bonus : undefined,
        addedAt: typeof item.addedAt === 'string' ? item.addedAt : '',
      }));
  } catch {
    return [];
  }
}

export function writeParticipated(accountId: string | undefined, items: ParticipatedCompetition[]) {
  if (!accountId) return;
  try {
    localStorage.setItem(STORAGE_PREFIX + accountId, JSON.stringify(items));
  } catch {
    /* 本地存储不可用时仅当前会话生效 */
  }
}

/** 从赛事库条目生成参加记录（保留赛事字段快照）。 */
export function participatedFromCompetition(competition: Competition & { edition?: number }, award: string): ParticipatedCompetition {
  return {
    id: competition.id,
    name: competition.name,
    edition: competition.edition,
    level: competition.level,
    category: competition.category || undefined,
    organizer: competition.organizer || undefined,
    registrationStart: competition.registrationStart || undefined,
    registrationEnd: competition.registrationEnd || undefined,
    eventStart: competition.eventStart || undefined,
    eventEnd: competition.eventEnd || undefined,
    entryUrl: competition.entryUrl,
    award,
    addedAt: new Date().toISOString(),
  };
}

/** 新建一条手填记录时用；其余字段由表单补。 */
export function manualParticipated(name: string, award: string): ParticipatedCompetition {
  return { id: uid(), name, level: '自行记录', award, addedAt: new Date().toISOString() };
}

/** 手填记录也要能补全所有字段，统一导出 id 生成器。 */
export function participatedId() {
  return uid();
}
