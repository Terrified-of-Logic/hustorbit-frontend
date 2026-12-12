import { describe, expect, it } from 'vitest';
import { buildPrepTimeline, competitionStatus, presentCompetition } from '../src/competitions';
import type { CompetitionRanking } from '../src/competitions';
import { competition } from './helpers';

const today = '2026-12-08';

describe('competitionStatus', () => {
  it('截止当天和截止前 7 天都算 closing，前 8 天算 open', () => {
    expect(competitionStatus(competition({ registrationEnd: '2026-12-08' }), today)).toBe('closing');
    expect(competitionStatus(competition({ registrationEnd: '2026-12-15' }), today)).toBe('closing');
    expect(competitionStatus(competition({ registrationEnd: '2026-12-16' }), today)).toBe('open');
  });

  it('报名未开始和已截止分别算 upcoming 和 closed', () => {
    expect(competitionStatus(competition({ registrationStart: '2026-12-09' }), today)).toBe('upcoming');
    expect(competitionStatus(competition({ registrationEnd: '2026-12-07' }), today)).toBe('closed');
  });
});

describe('presentCompetition', () => {
  it('没有服务端排序时只展示目录字段，不编造合适度', () => {
    const item = presentCompetition(competition({ registrationEnd: '2027-01-20' }), today);
    expect(item.fit).toBeNull();
    expect(item.eligible).toBeNull();
    expect(item.reason).toBe('');
    expect(item.unknowns).toEqual([]);
    expect(item.daysToDeadline).toBe(43);
  });

  it('原样带出服务端的资格、合适度、理由和待核实项', () => {
    const ranking: CompetitionRanking = {
      eligible: false, fit: 0, reason: '仅限大三、大四参加，你目前不符合条件', unknowns: ['年级资格待核实'],
    };
    const item = presentCompetition(competition({ registrationStart: '2026-12-20', registrationEnd: '2027-01-20' }), today, ranking);
    expect(item.eligible).toBe(false);
    expect(item.fit).toBe(0);
    expect(item.reason).toBe(ranking.reason);
    expect(item.unknowns).toEqual(ranking.unknowns);
    expect(item.status).toBe('upcoming');
    expect(item.daysToOpen).toBe(12);
  });

  it('保留评分覆盖率，无依据时不显示中性分', () => {
    const ranking = { eligible: true, fit: 50, reason: '', unknowns: [] };
    expect(presentCompetition(competition(), today, { ...ranking, fitCoverage: 0 }).fit).toBeNull();
    expect(presentCompetition(competition(), today, { ...ranking, fitCoverage: 65 }).fitCoverage).toBe(65);
  });

  it('合适度为 0 时仍然算已个性化', () => {
    const item = presentCompetition(competition(), today, { eligible: true, fit: 0, reason: '', unknowns: [] });
    expect(item.fit).toBe(0);
    expect(item.eligible).toBe(true);
  });
});

describe('buildPrepTimeline', () => {
  it('节点按日期升序，报名截止节点等于 registrationEnd，过去的节点标 past', () => {
    const nodes = buildPrepTimeline(competition({ registrationEnd: '2026-12-20' }), today);
    expect(nodes.map((node) => node.date)).toEqual([...nodes.map((node) => node.date)].sort());
    const register = nodes.find((node) => node.kind === '报名');
    expect(register?.date).toBe('2026-12-20');
    expect(nodes.find((node) => node.kind === '准备')?.past).toBe(true);
    expect(register?.past).toBe(false);
  });
});
