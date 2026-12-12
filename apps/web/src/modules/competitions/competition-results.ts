import { useEffect, useMemo, useState } from 'react';
import { presentCompetition, type RankedCompetition } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { competitionFromAPI, rankingFromAPI, type CompetitionList } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useData, useProfile } from '@/app/store';
import { LEVELS } from './labels';

export interface Filters {
  view: string;
  team: string;
  year: string;
  level: string;
  sort: string;
}

// 接口的日期是北京时间的日历日，学年从 9 月开始，不随浏览器时区变化。
export function academicYear(date: string) {
  if (!date) return '';
  const start = Number(date.slice(0, 4)) - Number(date.slice(5, 7) < '09');
  return `${start}-${start + 1}`;
}

export function readFilters(params: URLSearchParams, currentYear: string, signedIn: boolean): Filters {
  const year = params.get('year') ?? '';
  const team = params.get('team') ?? params.get('teamMode') ?? '';
  const level = params.get('level') ?? '';
  return {
    view: signedIn && params.get('view') !== 'all' ? 'recognized' : 'all',
    year: /^\d{4}-\d{4}$/.test(year) && Number(year.slice(5)) === Number(year.slice(0, 4)) + 1 ? year : currentYear,
    team: ['solo', 'team', 'both'].includes(team) ? team : '',
    level: LEVELS.some((name) => name === level && name !== '全部') ? level : '',
    sort: params.get('sort') === 'time' ? 'time' : 'default',
  };
}

function matches({ competition: event }: RankedCompetition, filters: Filters, currentYear: string, keyword: string) {
  if ((academicYear(event.registrationEnd || event.registrationStart) || currentYear) !== filters.year) return false;
  if (filters.team && (!event.teamModeKnown || event.teamMode !== filters.team)) return false;
  if (filters.level === '未识别' ? LEVELS.includes(event.level) : filters.level && filters.level !== event.level) return false;
  return !keyword || [event.name, event.organizer, event.category, ...event.tags].some((text) => text.toLowerCase().includes(keyword));
}

export const groupNames = { open: '报名中', upcoming: '即将报名', unannounced: '报名时间待公布', closed: '已截止' };
export type Group = keyof typeof groupNames;
export interface ListPosition {
  limits: Partial<Record<Group, number>>;
  closed: boolean;
  loaded?: number;
}
export const groupOrder = Object.keys(groupNames) as Group[];

function groupItems(items: RankedCompetition[], filters: Filters, currentYear: string, keyword: string) {
  const groups: Record<Group, RankedCompetition[]> = { open: [], upcoming: [], unannounced: [], closed: [] };
  let count = 0;
  let crawledAt = '';
  for (const item of items) {
    if (item.competition.crawledAt > crawledAt) crawledAt = item.competition.crawledAt;
    if (!matches(item, filters, currentYear, keyword)) continue;
    groups[item.status === 'closing' ? 'open' : item.status].push(item);
    count++;
  }
  if (filters.sort === 'time') {
    for (const group of Object.values(groups)) {
      group.sort((a, b) => (a.competition.registrationEnd || '9999').localeCompare(b.competition.registrationEnd || '9999'));
    }
  }
  return { groups, count, crawledAt };
}

function unpack(page: CompetitionList) {
  return page.groups.flatMap(({ items }) => items.map((item) =>
    presentCompetition(competitionFromAPI(item), page.asOf, rankingFromAPI(item))));
}

// 后续页跟随 useResource 的首屏缓存失效，返回列表时不必从第一条游标重新开始。
type Pages = { first: CompetitionList; items: RankedCompetition[]; cursor: string | null };
const cachedPages = new WeakMap<CompetitionList, Pages>();

export function useCompetitionResults(filters: Filters, query: string, currentYear: string, hash: string, restoreCount = 0) {
  const { account, api, recommendationScope } = useApp();
  const { record } = useProfile();
  const catalog = useData();
  const [mobile, setMobile] = useState(() => window.matchMedia('(width < 48rem)').matches);
  useEffect(() => {
    const media = window.matchMedia('(width < 48rem)');
    const update = () => setMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const criteria = new URLSearchParams({ view: filters.view });
  if (query.trim()) criteria.set('q', query.trim());
  if (filters.team) criteria.set('teamMode', filters.team);
  if (filters.level && filters.level !== '未识别') criteria.set('level', filters.level);
  if (record) {
    criteria.set('college', record.college);
    criteria.set('major', record.major);
    criteria.set('cohort', String(record.targetCohort));
  }
  const path = account ? `/competitions?${criteria}` : null;
  const list = useResource<CompetitionList>(api, path, JSON.stringify([recommendationScope, path]));
  const { loading, error, reload } = account ? list : catalog;
  const first = list.data;
  const [extra, setExtra] = useState<Pages>();
  const pages = useMemo(() => {
    if (!first) return;
    if (extra?.first === first) return extra;
    return cachedPages.get(first) ?? { first, items: unpack(first), cursor: first.nextCursor };
  }, [first, extra]);
  const items = useMemo(() => account ? pages?.items : catalog.competitions.map((item) => presentCompetition(item, catalog.today)),
    [account, pages, catalog.competitions, catalog.today]);
  const keyword = account ? '' : query.trim().toLowerCase(); // 服务端还匹配赛事别名。
  const results = useMemo(() => items && groupItems(items, filters, currentYear, keyword), [items, filters, currentYear, keyword]);
  const [previous, setPrevious] = useState<{ scope: string | null; results: NonNullable<typeof results> }>();
  useEffect(() => {
    if (results && !loading && !error) setPrevious({ scope: recommendationScope, results });
  }, [results, recommendationScope, loading, error]);
  const stale = previous?.scope === recommendationScope ? previous.results : undefined;
  const visible = loading || error ? stale ?? results : results;

  // API 只提供分组顺序和游标，没有学年、总量或截止日排序。普通浏览按需翻页；
  // 学年空页自动越过，跳转锚点要找到对应组，截止日排序则必须遍历完整结果。
  const key = `${path}:${filters.year}:${filters.level}:${filters.sort}`;
  const [more, setMore] = useState<{ key: string; count: number }>();
  const [failure, setFailure] = useState<{ pages: Pages; message: string }>();
  const pageError = failure && failure.pages === pages ? failure.message : undefined;
  const anchor = groupOrder.find((group) => hash === `#${group}`);
  const last = pages?.items.at(-1)?.status;
  const needsAnchor = anchor && !results?.groups[anchor].length && (!last ||
    groupOrder.indexOf(last === 'closing' ? 'open' : last) <= groupOrder.indexOf(anchor));
  const count = results?.count ?? 0;
  const hasMore = Boolean(pages?.cursor);
  const loadingMore = hasMore && !pageError && !loading && !error && (
    !mobile || filters.sort === 'time' || !count || count < restoreCount || (more?.key === key && count <= more.count) || Boolean(needsAnchor)
  );
  useEffect(() => {
    if (!loadingMore || !pages?.cursor || !path) return;
    const controller = new AbortController();
    void api<CompetitionList>(`${path}&cursor=${encodeURIComponent(pages.cursor)}`, { signal: controller.signal }).then((page) => {
      if (controller.signal.aborted) return;
      const next = { first: pages.first, items: pages.items.concat(unpack(page)), cursor: page.nextCursor };
      cachedPages.set(pages.first, next);
      setExtra(next);
    }, (cause: unknown) => {
      if (!controller.signal.aborted) setFailure({ pages, message: describeError(cause) });
    });
    return () => controller.abort();
  }, [api, loadingMore, pages, path]);

  function loadMore() {
    setFailure(undefined);
    setMore({ key, count });
  }
  function preview(next: Filters) {
    if (loading || error || hasMore || !items) return;
    if (account && (filters.view !== next.view || filters.team !== next.team || filters.level !== next.level)) return;
    if (filters.year === next.year && filters.team === next.team && filters.level === next.level) return count;
    return items.reduce((total, item) => total + Number(matches(item, next, currentYear, keyword)), 0);
  }
  return { mobile, visible, items, today: first?.asOf ?? catalog.today, loading, error, reload,
    hasMore, pageError, loadingMore, loadMore, preview, anchor, needsAnchor };
}
