import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { RefreshCw } from 'lucide-react';
import { courseLeverage, reviewPriority, weightedScore, type CourseRecord, type ReviewItem } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { semesterOfEnrollment, useBingyan, useData, useProfile, useSettings } from '@/app/store';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { BingyanStatus } from '@/components/BingyanStatus';
import { EmptyState, PageHeader, SectionCard, StateBanner } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { CourseEditor, type EditorTarget } from './CourseEditor';
import { CourseResources } from './CourseResources';
import { CourseRow, RESOURCE_LABEL, type Resource } from './CourseRow';

const tabs = [
  { id: 'current', label: '在修课程' },
  { id: 'completed', label: '已修课程' },
  { id: 'review', label: '复习规划' },
] as const;

type Tab = typeof tabs[number]['id'] | 'sync';

function SyncPanel({ onChanged }: { onChanged: () => void }) {
  const { status, keyMasked, bindingPending, feed, connect, disconnect } = useBingyan();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const connected = status === 'connected';

  async function changeBinding() {
    setError('');
    try {
      if (connected) await disconnect();
      else await connect(key);
      setKey('');
      onChanged();
    } catch (cause) { setError(describeError(cause)); }
  }

  return <div className="space-y-2 border-t-2 border-course bg-card p-4">
    {connected ? <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">冰岩同步</h2>
        <Button size="sm" disabled={feed.loading || bindingPending} onClick={feed.reload}>
          <RefreshCw aria-hidden="true" />{feed.loading ? '同步中…' : '立即同步'}
        </Button>
      </div>
      <BingyanStatus status={status} keyMasked={keyMasked} pending={bindingPending} onDisconnect={() => void changeBinding()} />
      {feed.data?.term ? <p className="meta-zh wrap-anywhere">{feed.data.term.name}</p> : null}
      <Button asChild variant="link" className="lg:hidden"><Link to="?tab=current">查看在修课程</Link></Button>
    </> : <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void changeBinding(); }}>
      <h2 className="text-xl font-semibold">连接冰岩</h2>
      <p className="text-sm text-ink-2">同步课表和已修课程，查看课程评价与资料。</p>
      {status === 'expired' ? <StateBanner kind="warning" title="冰岩 Key 已失效" description="输入新 Key 重新连接" /> : null}
      <Label htmlFor="courses-key">冰岩 Key</Label>
      <Input id="courses-key" required value={key} type="password" autoComplete="off" disabled={bindingPending}
        onChange={(event) => { setKey(event.target.value); setError(''); }} />
      <Button className="w-full" type="submit" disabled={bindingPending}>{bindingPending ? '正在连接…' : error ? '重试连接' : '连接并同步'}</Button>
      <a className="inline-flex min-h-11 items-center text-sm underline underline-offset-4" href="https://open.bingyan.net/keys" target="_blank" rel="noreferrer">在冰岩开放平台申请 Key</a>
    </form>}
    {error ? <p role="alert" className="wrap-anywhere text-sm text-destructive">{error}</p> : null}
  </div>;
}

function ReviewPlan({ review, target, loading }: { review: ReviewItem[]; target: number; loading: boolean }) {
  return <SectionCard title="复习规划" accent="course" description={`按学分、提分空间和估计风险排序，目标 ${target.toFixed(1)} 分`}>
    {review.length ? <ul className="divide-y divide-line-strong">
      {review.map((item, index) => {
        const riskTone = item.risk === '高' ? 'text-destructive' : item.risk === '中' ? 'text-warning-ink' : 'text-ink-2';
        return <li key={item.course.id} className="py-4 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <Link className="control-focus flex min-h-11 min-w-0 items-center gap-2 font-medium hover:underline"
              to={`?tab=current&course=${encodeURIComponent(item.course.id)}`}>
              <span className="meta-zh tabular">{String(index + 1).padStart(2, '0')}</span>
              <span className="min-w-0 wrap-anywhere text-base">{item.course.name}</span>
            </Link>
            <span className="flex shrink-0 items-baseline gap-1"><span className="meta-zh">建议投入</span>
              <span className="text-xl font-medium tabular">{item.suggestedDays}</span>天</span>
          </div>
          <div className="mt-3 h-1.5 bg-paper-2" aria-hidden="true">
            <span className="block h-full bg-course" style={{ width: `${Math.max(4, item.priority)}%` }} />
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2 tabular">
            <span>{item.course.credits} 学分</span><span>占本学期 {Math.round(item.weight * 100)}%</span>
            <span>估计 {item.estimate} 分</span><span>提分空间 {Number(item.room.toFixed(1))} 分</span>
            <span className={`font-medium ${riskTone}`}>{item.risk}风险</span>
          </p>
        </li>;
      })}
    </ul> : loading ? <p role="status">正在读取课程…</p> : <p className="text-sm text-muted-foreground">确认在修课程学分后可查看复习优先级。</p>}
  </SectionCard>;
}

export function CoursesPage() {
  const { target } = useSettings();
  const { today } = useData();
  const { record } = useProfile();
  const { status, courses, feed, grades, draftCourses, removeManualCourse, setExpectedScore, confirmCatalogCredits } = useBingyan();
  const { choices, details, items, selected, policy, curriculum, published, assigned, modules, policies, general, memberships, precision } = useAcademicCatalog();
  const enrollmentYear = record?.enrollmentYear;
  const { inProgress, completed, leverage, review, reviewById, weighted } = useMemo(() => {
    const matched = matchCurriculum(courses, curriculum, assigned, modules, semesterOfEnrollment(enrollmentYear));
    const eligible = policyRecords(matched, published, enrollmentYear);
    const review = reviewPriority(eligible, policy, { target });
    const display = matched.sort((a, b) => b.credits - a.credits);
    return {
      inProgress: display.filter((course) => course.status === 'in_progress'),
      completed: display.filter((course) => course.status === 'completed'),
      leverage: courseLeverage(eligible, policy), review,
      reviewById: new Map(review.map((item) => [item.course.id, item])),
      weighted: weightedScore(eligible, policy).weighted,
    };
  }, [courses, curriculum, assigned, modules, enrollmentYear, published, policy, target]);
  const unresolved = inProgress.filter((course) => course.source === 'bingyan' && !course.credits && course.creditCandidate === undefined).length;
  const connected = status === 'connected';
  const loading = feed.loading || draftCourses.loading || grades.loading || choices.loading || details.loading;
  const reliable = !loading && !feed.error && !feed.data?.stale && !draftCourses.error && !grades.error
    && !choices.error && !details.error && !memberships.error && !memberships.loading && !policies.loading && !policies.error
    && (Boolean(published) || (!general.error && !general.loading));

  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const requested = params.get('tab');
  const courseId = params.get('course');
  const newCourse = params.get('add') === 'new';
  const focused = courseId ? inProgress.find((course) => course.id === courseId || course.syncedId === courseId)
    ?? completed.find((course) => course.id === courseId || course.syncedId === courseId) : undefined;
  const tab: Tab = focused ? focused.status === 'completed' ? 'completed' : 'current'
    : requested === 'completed' || requested === 'review' || requested === 'sync' ? requested : 'current';
  const [editor, setEditor] = useState<EditorTarget>();
  const [resource, setResource] = useState<Resource>();
  const [feedback, setFeedback] = useState('');
  const [pendingWeight, setPendingWeight] = useState<{ before: number | null; previous: typeof grades.data }>();
  const sheetTrigger = useRef<HTMLButtonElement | null>(null);
  const notice = useRef<HTMLDivElement>(null);
  const revealed = useRef<string | undefined>(undefined);
  const showNotice = useRef(false);

  // Consume entry actions once. A later refresh of grades or estimates must not reopen a collapsed course.
  useEffect(() => {
    if (revealed.current === location.key) return;
    if (newCourse) {
      revealed.current = location.key;
      sheetTrigger.current = null;
      setFeedback('');
      setEditor(tab === 'completed' ? 'completed' : 'current');
      return;
    }
    if (courseId && (loading || !focused)) return;
    if (editor || resource) return;
    const frame = requestAnimationFrame(() => {
      revealed.current = location.key;
      if (showNotice.current) {
        showNotice.current = false;
        notice.current?.focus({ preventScroll: true });
        notice.current?.scrollIntoView({ block: 'start' });
      } else if (focused) {
        const row = document.getElementById(`course-${focused.id}`);
        const details = row?.querySelector('details');
        if (details) details.open = true;
        (details?.querySelector('summary') ?? row)?.focus({ preventScroll: true });
        row?.scrollIntoView({ block: 'start' });
      } else if (requested) {
        const section = document.getElementById(`courses-${tab}`);
        if (tab === 'sync') (document.getElementById('courses-key') ?? section)?.focus({ preventScroll: true });
        if (window.matchMedia('(min-width: 64rem)').matches) section?.scrollIntoView({ block: 'start' });
        else window.scrollTo(0, 0);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [location.key, newCourse, courseId, requested, focused, tab, loading, editor, resource]);

  // saveGrade only schedules a reload. Report a difference after actual grades return, not a client-side guess.
  useEffect(() => {
    if (!pendingWeight || loading) return;
    if (reliable && grades.data && grades.data !== pendingWeight.previous && weighted !== null) {
      const before = pendingWeight.before?.toFixed(precision);
      const after = weighted.toFixed(precision);
      const change = before && before !== after ? `${before} → ${after}` : after;
      setFeedback((message) => `${message} · 当前加权 ${change}`);
    }
    if (grades.error || grades.data !== pendingWeight.previous) setPendingWeight(undefined);
  }, [pendingWeight, reliable, loading, grades.data, grades.error, weighted, precision]);

  function restoreSheetFocus(event: Event) {
    const trigger = sheetTrigger.current;
    const element = trigger?.isConnected && trigger.getClientRects().length ? trigger : notice.current;
    if (!element) return;
    event.preventDefault();
    element.focus({ preventScroll: true });
  }

  function edit(value: EditorTarget, trigger: HTMLButtonElement) {
    sheetTrigger.current = trigger;
    setFeedback('');
    setPendingWeight(undefined);
    setEditor(value);
  }

  function closeEditor() {
    setEditor(undefined);
    if (newCourse) {
      const next = new URLSearchParams(params);
      next.delete('add');
      setParams(next, { replace: true });
    }
  }

  function saved(name: string, graded: boolean, more: boolean) {
    setFeedback(`《${name}》${graded ? '成绩已保存' : '已添加到在修课程'}`);
    setPendingWeight(graded && reliable ? { before: weighted, previous: grades.data } : undefined);
    if (more) return;
    showNotice.current = true;
    setEditor(undefined);
    sheetTrigger.current = null;
    setParams({ tab: graded ? 'completed' : 'current' }, { replace: true });
  }

  const actions = {
    status, removeManualCourse, setExpectedScore, confirmCatalogCredits, edit,
    showResource(value: Resource, trigger: HTMLButtonElement) {
      sheetTrigger.current = trigger;
      setResource(value);
    },
    onDeleted(course: CourseRecord) {
      setFeedback(`已删除《${course.name}》${course.status === 'completed' ? '的成绩' : ''}`);
      setPendingWeight(undefined);
      if (courseId) {
        showNotice.current = true;
        setParams({ tab }, { replace: true });
      } else requestAnimationFrame(() => {
        notice.current?.focus({ preventScroll: true });
        notice.current?.scrollIntoView({ block: 'nearest' });
      });
    },
  };

  function courseList(kind: 'current' | 'completed', list: CourseRecord[]) {
    const current = kind === 'current';
    return <section id={`courses-${kind}`} className={tab === kind ? '' : 'max-lg:hidden'}>
      <SectionCard title={`${current ? '在修' : '已修'}课程 · ${list.length} 门`} accent="course"
        actions={<Button size="sm" onClick={(event) => edit(kind, event.currentTarget)}>
          <span className="lg:hidden">添加课程</span><span className="hidden lg:inline">{current ? '添加课程' : '添加已修课程'}</span>
        </Button>}>
        {current && connected && feed.data && !feed.data.term && !feed.data.schedule.length ? (
          <p className="mb-3 bg-course-soft px-3 py-2 text-sm">冰岩还没有你的课表。在 Houstoday App 的「设置 → 课表云同步」上传本学期课表后，这里会显示在修课程。</p>
        ) : null}
        {current && unresolved > 0 ? <div className="mb-3 flex flex-wrap items-center justify-between gap-2 bg-course-soft px-3 py-2 text-sm">
          <span>{unresolved} 门暂未匹配学分{choices.loading || details.loading ? ' · 正在读取培养方案'
            : choices.error || details.error ? ' · 培养方案读取失败'
              : !items.length ? ' · 暂无适用培养方案' : !selected ? ' · 选择班型后自动匹配' : ''}</span>
          {choices.error || details.error ? <Button size="sm" variant="outline" onClick={choices.error ? choices.reload : details.reload}>重试</Button>
            : !selected && !choices.loading ? <Link to="/app/academic/curriculum" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">查看培养方案</Link> : null}
        </div> : null}
        {list.length ? <ul className={current ? 'space-y-3' : 'divide-y divide-line'}>
          {list.map((course) => <CourseRow key={course.id} course={course} today={today} actions={actions}
            leverage={leverage[course.id]} review={reviewById.get(course.id)} />)}
        </ul> : loading ? <p role="status">正在读取课程…</p> : current
          ? <EmptyState title="还没有在修课程" description="同步冰岩课表或手动录入课程后查看" />
          : <EmptyState title="还没有已修课程" description="录入成绩后可查看加权和推免认定" />}
      </SectionCard>
    </section>;
  }

  return <div className="space-y-4 lg:space-y-6">
    <PageHeader title="课程" accent="course" actions={
      <Button asChild size="sm" variant={connected ? 'outline' : 'default'} className="lg:hidden">
        <Link to="?tab=sync" aria-current={tab === 'sync' ? 'page' : undefined}><RefreshCw aria-hidden="true" />
          {connected ? '冰岩已连接' : status === 'expired' ? '重新连接冰岩' : '同步冰岩'}
        </Link>
      </Button>
    } />
    <nav aria-label="课程视图" className="grid grid-cols-3 border-b border-line lg:hidden" onKeyDown={(event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const { key, currentTarget, target } = event;
      if (!(target instanceof HTMLAnchorElement)) return;
      const next = key === 'Home' ? currentTarget.firstElementChild : key === 'End' ? currentTarget.lastElementChild
        : key === 'ArrowRight' ? target.nextElementSibling ?? currentTarget.firstElementChild
          : key === 'ArrowLeft' ? target.previousElementSibling ?? currentTarget.lastElementChild : null;
      if (next instanceof HTMLAnchorElement) {
        event.preventDefault();
        next.focus();
      }
    }}>
      {tabs.map(({ id, label }) => <Link key={id} to={`?tab=${id}`} aria-current={tab === id ? 'page' : undefined}
        className="control-focus flex min-h-12 items-center justify-center border-b-2 border-transparent text-sm font-medium text-ink-2 aria-[current=page]:border-course aria-[current=page]:bg-course-soft aria-[current=page]:text-course-ink">{label}</Link>)}
    </nav>
    <div ref={notice} tabIndex={-1} className="space-y-2 empty:m-0">
      {feedback && !editor ? <p role="status" className="wrap-anywhere bg-course-soft p-3 text-sm text-course-ink">{feedback}</p> : null}
      {courseId && !focused && !loading ? <p role="status" className="text-sm text-ink-2">未找到这门课程，请核对课程或重新同步。</p> : null}
      {feed.error || feed.data?.stale ? <StateBanner kind={feed.error ? 'error' : 'warning'} title="冰岩同步未完成"
        description={feed.error || '正在显示上次同步的课程。'} action={<Button size="sm" disabled={feed.loading} onClick={feed.reload}>重试同步</Button>} /> : null}
      {draftCourses.error ? <StateBanner kind="error" title="在修课程读取失败" description={draftCourses.error}
        action={<Button size="sm" onClick={draftCourses.reload}>重试</Button>} /> : null}
      {grades.error ? <StateBanner kind="error" title="成绩读取失败" description={grades.error}
        action={<Button size="sm" onClick={grades.reload}>重试</Button>} /> : null}
    </div>
    <div className="workspace-split">
      <div className={tab === 'current' || tab === 'completed' ? 'min-w-0 lg:space-y-4' : 'hidden min-w-0 space-y-4 lg:block'}>
        {courseList('current', inProgress)}
        {courseList('completed', completed)}
      </div>
      <div className={tab === 'sync' || tab === 'review' ? 'min-w-0 lg:space-y-4' : 'hidden min-w-0 space-y-4 lg:block'}>
        <section id="courses-sync" tabIndex={-1} className={tab === 'sync' ? '' : 'max-lg:hidden'}>
          <SyncPanel onChanged={() => { setResource(undefined); setFeedback(''); }} />
        </section>
        <section id="courses-review" className={tab === 'review' ? '' : 'max-lg:hidden'}>
          <ReviewPlan review={review} target={target} loading={loading} />
        </section>
      </div>
    </div>
    {editor ? <CourseEditor target={editor} feedback={feedback} onClose={closeEditor} onSaved={saved} restoreFocus={restoreSheetFocus} /> : null}
    <Sheet open={Boolean(resource)} onOpenChange={(open) => { if (!open) setResource(undefined); }}>
      <SheetContent side="right" onCloseAutoFocus={restoreSheetFocus} className="w-full! max-w-[480px]! gap-0 p-0">
        <SheetHeader className="shrink-0 border-b pr-14">
          <SheetTitle>{resource ? `${resource.name} · ${RESOURCE_LABEL[resource.mode]}` : '课程资料'}</SheetTitle>
          <SheetDescription className="sr-only">课程评价与资料</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {resource ? <CourseResources key={`${resource.id}:${resource.mode}`} id={resource.id} mode={resource.mode} /> : null}
        </div>
      </SheetContent>
    </Sheet>
  </div>;
}
