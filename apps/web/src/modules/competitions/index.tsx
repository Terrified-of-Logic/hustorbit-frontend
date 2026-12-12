import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { cn } from 'cn';
import { Link, useLocation, useSearchParams } from 'react-router';
import { addDays, presentCompetition } from '@hustorbit/rules';
import type { Competition, RankedCompetition } from '@hustorbit/rules';
import { useApp, useData, usePlan, useProfile } from '@/app/store';
import { SubNav } from '@/components/SubNav';
import { DataFreshness, DisclosureSummary, EmptyState, Reveal, SectionCard, StateBanner } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { CompetitionCard } from './CompetitionCard';
import { CompetitionDetail } from './CompetitionDetail';
import { DeadlineOrbit } from './DeadlineOrbit';
import { isOpen } from './labels';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { uid } from '@/lib/format';
import { describeError, request, type PlanRecord, type PlanTask } from '@/app/api';
import { useResource } from '@/app/resources';
import { competitionFromAPI, rankingFromAPI, type CompetitionDetails, type CompetitionList } from '@/app/competition-data';
import { CompetitionLeads } from './CompetitionLeads';
import { FieldSelect } from '@/components/FieldSelect';

export function CompetitionsPage() {
  const { account, api, personalization, recommendationScope } = useApp();
  const { record } = useProfile();
  const catalog = useData();
  const { hash } = useLocation();
  const { has, toggle, loading: saving, error: favoriteError, reload: reloadFavorites } = usePlan();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const requestedDetail = params.get('detail');
  const view = account && params.get('view') !== 'all' ? 'recognized' : 'all';
  const setQuery = (value: string) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value) next.set('q', value);
    else next.delete('q');
    return next;
  }, { replace: true });
  const setView = (value: string) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value === 'all') next.set('view', value);
    else next.delete('view');
    return next;
  });
  const [team, setTeam] = useState('');
  const [level, setLevel] = useState('');
  const [sort, setSort] = useState<'default' | 'time'>('default');
  const currentYear = academicYear(catalog.today);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [year, setYear] = useState(currentYear);
  const selectedYear = year || currentYear;
  const activeFilters = [
    view === 'recognized' && '专业加分',
    selectedYear !== currentYear && selectedYear,
    team && (team === 'solo' ? '个人' : '组队'),
    level,
    sort === 'time' && '按截止时间',
  ].filter(Boolean);
  function showAll() {
    setLevel('');
    setTeam('');
    setYear(currentYear);
    setSort('default');
    setParams(account ? { view: 'all' } : {}, { replace: true });
  }
  const yearOptions = (() => {
    const start = Number(currentYear.split('-')[0]);
    if (!Number.isFinite(start)) return [] as { value: string; label: string }[];
    return Array.from({ length: 4 }, (_, index) => {
      const from = start - index;
      return { value: `${from}-${from + 1}`, label: `${from}-${from + 1} 学年` };
    });
  })();
  const criteria = new URLSearchParams({ view });
  if (query.trim()) criteria.set('q', query.trim());
  if (team) criteria.set('teamMode', team);
  if (level && level !== '未识别') criteria.set('level', level);
  if (record) {
    criteria.set('college', record.college); criteria.set('major', record.major); criteria.set('cohort', String(record.targetCohort));
  }
  const criteriaKey = criteria.toString();
  const list = useResource<CompetitionList>(api, account ? `/competitions?${criteriaKey}` : null, JSON.stringify([recommendationScope, criteriaKey]));
  const currentList = list.stale ? undefined : list.data;
  // 一次加载所有分页，页面不做翻页
  const [extra, setExtra] = useState<{ first: CompetitionList; groups: CompetitionList['groups'] }>();
  const extraGroups = extra?.first === currentList ? extra?.groups : undefined;
  useEffect(() => {
    const first = currentList;
    if (!account || !first?.nextCursor) return;
    const controller = new AbortController();
    (async () => {
      const groups: CompetitionList['groups'] = [];
      let cursor = first.nextCursor;
      try {
        while (cursor && !controller.signal.aborted) {
          const params = new URLSearchParams(criteriaKey);
          params.set('cursor', cursor);
          const page = await api<CompetitionList>(`/competitions?${params.toString()}`, { signal: controller.signal });
          groups.push(...page.groups);
          cursor = page.nextCursor;
        }
        if (!controller.signal.aborted) setExtra({ first, groups });
      } catch {
        /* 拉取失败时保留第一页 */
      }
    })();
    return () => controller.abort();
  }, [api, account, criteriaKey, currentList]);
  const today = currentList?.asOf ?? catalog.today;
  const loading = account ? list.loading : catalog.loading;
  const error = account ? list.error : catalog.error;
  const reload = account ? list.reload : catalog.reload;
  // 排序、资格和理由都由服务端给出；公开浏览时只有目录字段。
  const ranked = useMemo<RankedCompetition[]>(() => {
    if (!account) return catalog.competitions.map((competition) => presentCompetition(competition, today));
    return [...(currentList?.groups ?? []), ...(extraGroups ?? [])].flatMap(({ items }) =>
      items.map((item) => presentCompetition(competitionFromAPI(item), today, rankingFromAPI(item))));
  }, [account, currentList, extraGroups, catalog.competitions, today]);
  const crawledAt = ranked.reduce((date, item) => item.competition.crawledAt > date ? item.competition.crawledAt : date, '');
  const keyword = query.trim().toLowerCase();
  const knownLevels = new Set(['国际级', '国家级', '省级', '校级']);
  const visible = ranked.filter(({ competition }) => {
    const levelOk = !level
      || (level === '未识别' ? !knownLevels.has(competition.level) : competition.level === level);
    const teamOk = !team || (competition.teamModeKnown && competition.teamMode === team);
    const keywordOk = account || !keyword || [competition.name, competition.organizer, competition.category, ...competition.tags]
      .some((value) => value.toLowerCase().includes(keyword));
    const yearOf = academicYear(competition.registrationEnd || competition.registrationStart);
    const yearOk = yearOf ? yearOf === selectedYear : selectedYear === currentYear;
    return levelOk && teamOk && keywordOk && yearOk;
  });
  const ordered = sort === 'time'
    ? [...visible].sort((a, b) => (a.competition.registrationEnd || '9999').localeCompare(b.competition.registrationEnd || '9999'))
    : visible;
  const groups = { open: ordered.filter(isOpen), upcoming: ordered.filter((item) => item.status === 'upcoming'),
    unannounced: ordered.filter((item) => item.status === 'unannounced'), closed: ordered.filter((item) => item.status === 'closed') };
  useEffect(() => {
    if (!loading && ['#open', '#upcoming', '#unannounced'].includes(hash)) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, loading]);
  const present = ranked.find((item) => item.competition.id === requestedDetail);
  const detailResource = useResource<CompetitionDetails>(account ? api : request, requestedDetail && !present
    ? `${account ? '' : '/content'}/competitions/${encodeURIComponent(requestedDetail)}` : null, recommendationScope);
  const detail = present ?? (detailResource.data
    ? presentCompetition(competitionFromAPI(detailResource.data), today, rankingFromAPI(detailResource.data)) : null);
  const detailTrigger = useRef<HTMLButtonElement>(null);
  const openDetail = (item: RankedCompetition, trigger: HTMLButtonElement) => {
    detailTrigger.current = trigger;
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('detail', item.competition.id);
      return next;
    }, { replace: true });
  };
  const closeDetail = () => setParams((previous) => {
    const next = new URLSearchParams(previous);
    next.delete('detail');
    return next;
  }, { replace: true });

  const card = (item: RankedCompetition) => (
    <CompetitionCard
      key={item.competition.id}
      item={item}
      inPlan={has(item.competition.id)}
      muted={item.status === 'closed'}
      personalized={account ? personalization && item.fit !== null : false}
      canSave={Boolean(account)}
      saving={saving}
      onToggle={() => void toggle(item.competition.id)}
      onOpen={(trigger) => openDetail(item, trigger)}
    />
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className={account ? "titled-subnav-header" : "pb-1"}>
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="w-1.5 self-stretch min-h-10" style={{ backgroundColor: 'var(--competition)' }} />比赛
        </h1>
        {account ? <SubNav group="competitions" /> : null}
      </header>
      <div className="space-y-3 border border-line bg-card p-3 sm:p-4">
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
          <div className="flex min-w-0 items-center gap-2 xl:flex-1">
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-2" />
              <Input ref={searchRef} aria-label="搜索比赛" placeholder="搜索比赛" enterKeyHint="search"
                className="competition-search pr-10" value={query} onChange={(event) => setQuery(event.target.value)} />
              {query ? <Button variant="ghost" size="icon" aria-label="清空搜索" className="absolute top-1/2 right-0 -translate-y-1/2"
                onClick={() => { setQuery(''); searchRef.current?.focus(); }}><X /></Button> : null}
            </div>
            <Button variant="outline" className="gap-1 px-2 md:hidden" aria-expanded={filtersOpen} aria-controls="competition-filters"
              onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal />{filtersOpen ? '收起' : '筛选'}</Button>
          </div>
          <div id="competition-filters" className={cn('flex-col gap-2 md:flex xl:flex-row xl:items-center', filtersOpen ? 'flex' : 'hidden')}>
            <div className="grid min-w-0 gap-2 min-[380px]:grid-cols-2 md:flex">
              {account ? <FieldSelect className="xl:w-auto xl:min-w-36" label="赛事范围" value={view} onChange={setView}
                options={[{ value: 'recognized', label: '本专业加分相关' }, { value: 'all', label: '全部比赛' }]} /> : null}
              <FieldSelect className={account ? 'xl:w-auto xl:min-w-36' : 'min-[380px]:col-span-2 xl:w-auto xl:min-w-36'} label="按学年筛选" value={selectedYear} onChange={setYear}
                options={yearOptions} />
              <FieldSelect className="xl:w-auto xl:min-w-28" label="按组队方式筛选" value={team} onChange={setTeam}
                options={[{ value: '', label: '全部组队' }, { value: 'solo', label: '个人' }, { value: 'team', label: '组队' }]} />
              <FieldSelect className="xl:w-auto xl:min-w-28" label="按级别筛选" value={level} onChange={setLevel}
                options={[{ value: '', label: '全部级别' }, { value: '国际级', label: '国际级' }, { value: '国家级', label: '国家级' },
                  { value: '省级', label: '省级' }, { value: '校级', label: '校级' }, { value: '未识别', label: '未识别' }]} />
            </div>
            <div role="group" aria-label="排序方式" className="grid shrink-0 grid-cols-2 gap-1 md:flex">
              <Button variant="choice" aria-pressed={sort === 'default'} onClick={() => setSort('default')}>默认排序</Button>
              <Button variant="choice" aria-pressed={sort === 'time'} onClick={() => setSort('time')}>按截止时间</Button>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          {!loading && !error && crawledAt ? <DataFreshness crawledAt={crawledAt} total={visible.length} /> : null}
          {activeFilters.length > 0 || query ? <div className="flex flex-wrap items-center gap-x-2">
            {!filtersOpen ? <span className="meta-zh md:hidden">{activeFilters.join(' · ')}</span> : null}
            <Button size="sm" variant="link" onClick={showAll}>重置</Button>
          </div> : null}
        </div>
      </div>

      {loading ? <ListSkeleton /> : null}
      {favoriteError ? <StateBanner kind="error" title="收藏操作失败" description={favoriteError}
        action={<Button size="sm" onClick={reloadFavorites}>刷新收藏</Button>} /> : null}

      {error ? (
          <StateBanner
            kind="error"
            title="竞赛数据加载失败"
            description={error}
            action={
              <Button size="sm" onClick={reload}>
                重试
              </Button>
            }
          />
      ) : null}

      {!loading && !error && visible.length === 0 ? (
        <EmptyState
          title={view === 'recognized' ? '暂无符合条件的加分赛事' : '没有符合条件的比赛'}
          description={view === 'recognized' ? (record
            ? '按专业和推免届别匹配。'
            : '请先在设置中填写学院、专业和推免届别。') : undefined}
          action={
            <Button size="sm" variant="outline" onClick={showAll}>
              显示全部
            </Button>
          }
        />
      ) : null}

      {!loading && !error && visible.length > 0 ? (
        <>
          <section id="open" className="scroll-mt-20"><Reveal className="space-y-3">
            <GroupTitle title="可报名" count={groups.open.length} />
            {groups.open.length > 0 ? (
              <div className="competition-grid">{groups.open.map(card)}</div>
            ) : (
              <p className="text-sm text-muted-foreground">暂无可报名比赛</p>
            )}
          </Reveal></section>

          {groups.upcoming.length > 0 ? <section id="upcoming" className="scroll-mt-20"><Reveal className="space-y-3" delay={0.05}>
            <GroupTitle title="即将报名" count={groups.upcoming.length} />
            <div className="competition-grid">{groups.upcoming.map(card)}</div>
          </Reveal></section> : null}

          {groups.unannounced.length > 0 ? <section id="unannounced" className="scroll-mt-20"><Reveal className="space-y-3">
            <GroupTitle title="报名时间待公布" count={groups.unannounced.length} />
            <div className="competition-grid">{groups.unannounced.map(card)}</div>
          </Reveal></section> : null}
          {groups.closed.length > 0 ? <Reveal className="space-y-3" delay={0.1}>
            <details>
              <DisclosureSummary className="disclosure-surface border border-line px-3">
                <span className="inline-flex items-center gap-2">已截止 <Badge variant="secondary">{groups.closed.length} 场</Badge></span>
              </DisclosureSummary>
              <div className="mt-3 competition-grid">{groups.closed.map(card)}</div>
            </details>
          </Reveal> : null}
        </>
      ) : null}

      {requestedDetail && !detail ? (detailResource.loading ? <p role="status">正在读取比赛…</p> : detailResource.error ?
        <p role="alert">{detailResource.error} <Button size="sm" onClick={detailResource.reload}>重试</Button></p> : null) : null}
      {account ? <CompetitionLeads /> : null}
      <CompetitionDetail
        item={detail}
        open={Boolean(requestedDetail && detail)}
        inPlan={detail ? has(detail.competition.id) : false}
        onToggle={() => {
          if (detail) void toggle(detail.competition.id);
        }}
        onClose={closeDetail}
        onCloseAutoFocus={(event) => {
          if (!detailTrigger.current?.isConnected) return;
          event.preventDefault();
          detailTrigger.current.focus({ preventScroll: true });
        }}
      />
    </div>
  );
}

export function PlanSection() {
  const { items, loading, error, reload, toggle } = usePlan();
  const { today } = useData();
  const { hash } = useLocation();
  useEffect(() => {
    if (!loading && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [loading, hash]);
  const planEntries = items.map((competition) => ({
    competition,
    closed: competition.status === 'closed' || competition.registrationEnd < today,
  }));
  return (
    <div className="space-y-4">
      {loading ? <ListSkeleton /> : null}

      {error ? (
        <StateBanner
          kind="error"
          title="计划列表出错"
          description={error}
          action={
            <Button size="sm" onClick={reload}>
              重试
            </Button>
          }
        />
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState title="计划里还没有比赛" description="在比赛页点击「加入计划」后开始"
          action={<Button asChild><Link to="/app/competitions">去看比赛</Link></Button>} />
      ) : null}
      {items.length ? <div className="workspace-split">
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          {items.map((competition) => <PlanItem key={competition.id} competition={competition}
            onRemove={() => void toggle(competition.id)} />)}
        </div>
        {!loading && !error ? <DeadlineOrbit items={planEntries} today={today} /> : null}
      </div> : null}
    </div>
  );
}

function PlanItem({ competition, onRemove }: { competition: Competition; onRemove: () => void }) {
  const { api, account, planningRevision } = useApp();
  const path = `/plans/${encodeURIComponent(competition.id)}`;
  const plan = useResource<PlanRecord>(api, path, account ? `${account.id}:${planningRevision}` : null);
  const [saved, setSaved] = useState<{ record: PlanRecord; revision: number }>();
  const [draft, setDraft] = useState<{ tasks: PlanTask[]; updatedAt: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const record = saved?.revision === planningRevision ? saved.record : plan.data;
  const tasks = draft?.tasks ?? record?.tasks ?? [];

  function writeDraft(next: PlanTask[]) {
    if (record) setDraft({ tasks: next, updatedAt: draft?.updatedAt ?? record.updatedAt });
  }
  const done = tasks.filter((task) => task.done).length;
  const percent = tasks.length ? Math.round(100 * done / tasks.length) : 0;

  async function save() {
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      const next = await api<PlanRecord>(`${path}/tasks`, { method: 'PUT', body: draft });
      setSaved({ record: next, revision: planningRevision });
      setDraft(null);
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  async function acknowledge() {
    setBusy(true);
    setError('');
    try {
      await api<void>(`${path}/acknowledge`, { method: 'POST' });
      setSaved(undefined);
      plan.reload();
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  function edit(id: string, patch: Partial<PlanTask>) {
    writeDraft(tasks.map((task) => task.id === id ? { ...task, ...patch } : task));
  }

  function suggest() {
    const anchor = record?.officialNodes.find((node) => node.date === competition.registrationEnd && node.date);
    const targets = [{ title: '核对报名资格与材料', offset: -7 }, { title: '完成报名', offset: 0 }];
    writeDraft(targets.map(({ title, offset }) => ({
      id: uid(), title, done: false, affectedBy: anchor?.id ?? null,
      dueDate: anchor?.date ? addDays(anchor.date, offset) : null,
    })));
  }

  return (
    <div id={competition.id} className="scroll-mt-18"><SectionCard title={competition.name}
      description={competition.registrationEnd ? `报名截止 ${competition.registrationEnd}` : '报名截止时间待公布'}
      accent="competition" actions={<Button variant="ghost" size="sm" onClick={onRemove}>移出计划</Button>}>
      {plan.loading && !record ? <p role="status">正在读取计划…</p> : null}
      {plan.error ? <p role="alert">{plan.error} <Button variant="outline" size="sm" onClick={plan.reload}>重试</Button></p> : null}
      {record ? <div className="space-y-4">
        {record.officialNodes.some((node) => node.changed) ? <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">官方节点时间有变化</Badge>
          <Button size="sm" variant="outline" disabled={busy || draft !== null} onClick={() => void acknowledge()}>确认已查看</Button>
        </div> : null}
        {record.officialNodes.length ? <details className="space-y-2">
          <DisclosureSummary>官方节点（{record.officialNodes.length}）</DisclosureSummary>
          <ul className="space-y-1 text-sm">
            {record.officialNodes.map((node) => <li key={node.id}>{node.label} · {node.date ?? '待公布'}
              {node.changed ? <Badge className="ml-2" variant="outline">时间有变化</Badge> : null}</li>)}
          </ul>
        </details> : <p className="text-sm text-muted-foreground">暂无已公布节点</p>}
        <div className="flex items-center gap-3">
          <Progress value={percent} aria-label={`完成度 ${percent}%`} />
          <span className="shrink-0 text-sm">已完成 {done}/{tasks.length}</span>
        </div>
        <div className="space-y-2">
          {tasks.map((task, index) => <div key={task.id} className="flex flex-wrap items-center gap-2">
            <Label className="min-h-9 gap-2">
              <input type="checkbox" className="size-4" aria-label={`完成 ${task.title || index + 1}`} checked={task.done} disabled={busy}
                onChange={(event) => edit(task.id, { done: event.target.checked })} />
              <span className={cn('text-sm', task.done && 'text-muted-foreground line-through')}>{task.title || `任务 ${index + 1}`}</span>
            </Label>
            <Input aria-label={`任务 ${index + 1} 标题`} className="min-w-32 flex-1" value={task.title} maxLength={100}
              disabled={busy} onChange={(event) => edit(task.id, { title: event.target.value })} />
            <Input type="date" aria-label={`任务 ${index + 1} 日期`} className="w-auto" value={task.dueDate ?? ''}
              disabled={busy} onChange={(event) => edit(task.id, { dueDate: event.target.value || null })} />
            {task.affectedBy && record.officialNodes.some((node) => node.id === task.affectedBy && node.changed)
              ? <Badge variant="outline">核对关联节点</Badge> : null}
            <Button variant="ghost" size="icon-sm" aria-label={`删除任务 ${task.title || index + 1}`} disabled={busy}
              onClick={() => writeDraft(tasks.filter((item) => item.id !== task.id))}><X /></Button>
          </div>)}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => writeDraft([...tasks, {
            id: uid(), title: '', dueDate: null, done: false, affectedBy: null,
          }])}>新增任务</Button>
          {tasks.length === 0 ? <Button size="sm" variant="outline" disabled={busy} onClick={suggest}>生成建议任务</Button> : null}
          {draft ? <><Button size="sm" disabled={busy || tasks.some((task) => !task.title.trim())} onClick={() => void save()}>保存任务</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setDraft(null); setSaved(undefined); setError(''); plan.reload(); }}>取消</Button></> : null}
        </div>
      </div> : null}
    </SectionCard></div>
  );
}

function GroupTitle({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <h2 className="h3">{title}</h2>
      <span className="text-sm text-ink-2 tabular">{count} 场</span>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="competition-grid" aria-busy="true" aria-label="正在加载竞赛数据">
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className="h-52 w-full rounded-xl" />
      ))}
    </div>
  );
}

export function PlanPage() {
  return (
    <div className="workspace-page">
      <header className="titled-subnav-header">
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="w-1.5 self-stretch min-h-10" style={{ backgroundColor: 'var(--competition)' }} />比赛
        </h1>
        <SubNav group="competitions" />
      </header>
      <PlanSection />
    </div>
  );
}

/** 按 9 月学年边界计算所属学年。 */
function academicYear(value: string): string {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  return date.getMonth() + 1 >= 9 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}
