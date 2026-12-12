import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { courseLeverage, reviewPriority } from '@hustorbit/rules';
import type { CourseCategory, CourseRecord } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { currentTerm, semesterOfEnrollment, useBingyan, useData, useProfile, useSettings } from '@/app/store';
import { findCurriculumCourse, matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { DisclosureSummary, EmptyState, PageHeader, SectionCard, StateBanner } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Slider } from '@/components/ui/slider';
import { dateTime, signed } from '@/lib/format';
import { CourseResources } from './CourseResources';

const CATEGORIES: CourseCategory[] = ['必修', '限选', '任选', '实践'];
const DEFAULT_EXPECTED = 85;
const RESOURCE_LABEL = { evaluation: '课程评价', materials: '1037wiki 资料' } as const;

function CourseEditor({ course, onDone, past = false }: { course?: CourseRecord; onDone: () => void; past?: boolean }) {
  const { addManualCourse, saveGrade } = useBingyan();
  const [name, setName] = useState(course?.name ?? '');
  const [credits, setCredits] = useState(course?.credits ? String(course.credits) : '');
  const [category, setCategory] = useState<CourseCategory>(course?.categoryKnown === false ? '必修' : course?.category ?? '必修');
  const [score, setScore] = useState(course?.score == null ? '' : String(course.score));
  const [term, setTerm] = useState(course?.term || currentTerm());
  const [code, setCode] = useState(course?.code ?? '');
  const [instructor, setInstructor] = useState(course?.instructor ?? '');
  const [gradedOn, setGradedOn] = useState(course?.gradedOn ?? '');
  const [gradeLabel, setGradeLabel] = useState(course?.gradeLabel ?? '');
  const { published, curriculum } = useAcademicCatalog();
  const matched = findCurriculumCourse(curriculum, name, code.trim());
  const planCredits = matched?.credits || (course?.creditSource === 'curriculum' && course.name === name ? course.credits : undefined);
  const gradeLabels = Object.keys(published?.gradeScaleValues ?? {});
  const [retake, setRetake] = useState(course?.retake ?? false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // 次要字段默认收起；课程本身带这些值时自动展开，避免编辑时被静默清掉。
  const [moreOpen, setMoreOpen] = useState(Boolean(course && (course.code || course.instructor || course.gradedOn || course.gradeLabel || course.retake)));

  return <form className="space-y-4" onSubmit={async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const input = { name, credits: planCredits ?? Number(credits), category, score: score === '' ? null : Number(score), term,
      courseCode: matched?.code || code, courseId: course?.syncedId ?? (course?.id.startsWith('manual-') ? course.id : undefined),
      retake, instructor, gradedOn, gradeLabel };
    try {
      if (course?.gradeId) await saveGrade(input, course.gradeId);
      else await addManualCourse(input);
      onDone();
    } catch (error) { setMessage(describeError(error)); }
    finally { setBusy(false); }
  }}>
    <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
      <Label className="flex flex-col items-start sm:col-span-2">课程名<Input required maxLength={50} value={name} onChange={(event) => setName(event.target.value)} /></Label>
      <Label className="flex flex-col items-start">学分
        <Input required type="number" min={0.01} max={60} step="any" readOnly={planCredits !== undefined}
          value={planCredits ?? credits} onChange={(event) => setCredits(event.target.value)} /></Label>
      <Label className="flex flex-col items-start">成绩<Input required={past || (Boolean(course) && !gradeLabel)} disabled={Boolean(gradeLabel)} type="number" min={0} max={100} step="any" value={score} onChange={(event) => setScore(event.target.value)} placeholder={gradeLabel ? '已填等级成绩' : past ? '已修课程要填成绩' : course ? '' : '留空表示在修'} /></Label>
      <Label className="flex flex-col items-start">学期<Input required pattern="[0-9]{4}[12]" value={term} onChange={(event) => setTerm(event.target.value)} title="四位学年起始年份加学期号，例如 20261" /></Label>
      <div className="space-y-1.5">
        <Label htmlFor="course-category">类别</Label>
        <FieldSelect id="course-category" label="类别" value={category} onChange={(next) => setCategory(next as CourseCategory)}
          options={CATEGORIES.map((item) => ({ value: item, label: item }))} />
      </div>
    </fieldset>
    <details className="space-y-3 border border-line p-3" open={moreOpen} onToggle={(event) => setMoreOpen(event.currentTarget.open)}>
      <DisclosureSummary>更多字段（选填）</DisclosureSummary>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <Label className="flex flex-col items-start">课程代码<Input value={code} onChange={(event) => setCode(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">教师<Input maxLength={80} value={instructor} onChange={(event) => setInstructor(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">出分日期<Input type="date" value={gradedOn} onChange={(event) => setGradedOn(event.target.value)} /></Label>
        {gradeLabels.length ? <div className="space-y-1.5">
          <Label htmlFor="course-grade-label">等级成绩</Label>
          <FieldSelect id="course-grade-label" label="等级成绩" value={gradeLabel} onChange={setGradeLabel}
            options={[{ value: '', label: '填写百分制' }, ...gradeLabels.map((label) => ({ value: label, label }))]} />
        </div> : null}
        <Label className="min-h-9 items-center"><input type="checkbox" className="size-4" checked={retake} onChange={(event) => setRetake(event.target.checked)} /> 重修</Label>
      </fieldset>
    </details>
    <div className="flex items-center gap-3">
      <Button disabled={busy}>{course ? '保存成绩' : past ? '添加已修课程' : '添加课程'}</Button>
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
    </div>
  </form>;
}

type Editor = CourseRecord | 'new' | 'past';

export function CoursesPage() {
  const { target } = useSettings();
  const { today } = useData();
  const { status, keyMasked, updatedAt, courses, feed, connect, disconnect, bindingPending, removeManualCourse, setExpectedScore, grades, draftCourses, confirmCatalogCredits } = useBingyan();
  const { record } = useProfile();
  const { choices, details, items, selected, policy, curriculum, published, assigned, modules } = useAcademicCatalog();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [gradeError, setGradeError] = useState('');
  const [confirmingCredit, setConfirmingCredit] = useState<string>();
  const [editor, setEditor] = useState<Editor>();
  const [resource, setResource] = useState<{ id: string; name: string; mode: 'evaluation' | 'materials' }>();
  const displayCourses = useMemo(
    () => matchCurriculum(courses, curriculum, assigned, modules, semesterOfEnrollment(record?.enrollmentYear)).sort((a, b) => (b.credits || 0) - (a.credits || 0)),
    [courses, curriculum, assigned, modules],
  );
  const eligibleCourses = policyRecords(displayCourses, published, record?.enrollmentYear);
  const leverage = courseLeverage(eligibleCourses, policy);
  const review = reviewPriority(eligibleCourses, policy, { target });
  const inProgress = displayCourses.filter((course) => course.status === 'in_progress');
  const completed = displayCourses.filter((course) => course.status === 'completed');
  const connected = status === 'connected';
  const unresolved = inProgress.filter((course) => course.source === 'bingyan' && !course.credits && course.creditCandidate === undefined).length;

  const sheetTrigger = useRef<HTMLButtonElement>(null);

  function restoreSheetFocus(event: Event) {
    if (!sheetTrigger.current?.isConnected) return;
    event.preventDefault();
    sheetTrigger.current.focus({ preventScroll: true });
  }

  async function changeBinding(value?: string) {
    setError('');
    try {
      if (value === undefined) await disconnect();
      else await connect(value);
      setKey('');
      setResource(undefined);
    } catch (cause) { setError(describeError(cause)); }
  }

  async function confirmReference(course: CourseRecord) {
    if (!course.syncedId || course.creditCandidate === undefined) return;
    setConfirmingCredit(course.id);
    setGradeError('');
    try {
      await confirmCatalogCredits(course.syncedId, course.creditCandidate);
    } catch (cause) {
      setGradeError(describeError(cause));
    } finally {
      setConfirmingCredit(undefined);
    }
  }

  return <div className="space-y-6">
    <PageHeader title="课程" accent="course" />

    {draftCourses.error ? <StateBanner kind="error" title="在修课程读取失败" description={draftCourses.error}
      action={<Button size="sm" onClick={draftCourses.reload}>重试</Button>} /> : null}
    {grades.error ? <StateBanner kind="error" title="成绩读取失败" description={grades.error}
      action={<Button size="sm" onClick={grades.reload}>重试</Button>} /> : null}

    <div className="workspace-split">
      <div className="min-w-0 space-y-4">
        <SectionCard title={`在修课程 · ${inProgress.length} 门`} accent="course"
          actions={<Button size="sm" onClick={(event) => {
            sheetTrigger.current = event.currentTarget;
            setEditor('new');
          }}>添加课程</Button>}>
          {gradeError ? <p role="alert" className="text-sm text-destructive">{gradeError}</p> : null}
          {status === 'connected' && feed.data && !feed.data.term && !feed.data.schedule.length ? (
            <div className="mb-3 bg-course-soft px-3 py-2 text-sm">
              冰岩还没有你的课表。在 Houstoday App 的「设置 → 课表云同步」上传本学期课表后，这里会显示在修课程。
            </div>
          ) : null}
          {unresolved > 0 ? <div className="mb-3 flex flex-wrap items-center justify-between gap-2 bg-course-soft px-3 py-2 text-sm">
            <span>{unresolved} 门暂未匹配学分{choices.loading || details.loading ? ' · 正在读取培养方案'
              : choices.error || details.error ? ' · 培养方案读取失败'
                : !items.length ? ' · 暂无适用培养方案' : !selected ? ' · 选择班型后自动匹配' : ''}</span>
            {!selected && !choices.loading ? <Link to="/app/academic" className="shrink-0 font-medium underline underline-offset-4">查看培养方案</Link> : null}
          </div> : null}
          {inProgress.some((course) => !course.credits && course.creditCandidate !== undefined) ? (
            <p className="mb-2 text-sm text-muted-foreground">展开课程，核对参考学分。</p>
          ) : null}
          {inProgress.length ? <ul className="space-y-3">{inProgress.map((course) => {
            const { syncedId } = course;
            const metadata = [course.instructor, course.term, course.code].filter(Boolean).join(' · ');
            const expected = course.expectedScore ?? DEFAULT_EXPECTED;

            return <li key={course.id}>
              <details className="border border-line bg-paper open:border-course/40 [--disclosure-active:var(--course-soft)]">
                <DisclosureSummary className="min-h-14 px-4 text-base font-semibold">
                  <span className="flex w-full min-w-0 items-baseline justify-between gap-3">
                    <span className="min-w-0">{course.name}</span>
                    {course.credits > 0 ? (
                      <span className="shrink-0 text-[20px] leading-none font-normal tabular">{course.credits}分</span>
                    ) : null}
                  </span>
                </DisclosureSummary>
                <div className="space-y-4 border-t border-line px-4 py-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    {metadata ? <p className="text-sm text-muted-foreground">{metadata}</p> : null}
                    <Badge variant="outline">{course.extracurricular ? '课外必修' : course.categoryKnown === false ? '类别待核对' : course.category}</Badge>
                    <Badge variant="outline">{course.status === 'in_progress' ? '在修' : course.score === null ? '已修 · 未录成绩' : course.gradeLabel ? `${course.gradeLabel}（${course.score} 分）` : `${course.score} 分`}</Badge>
                  </div>
                  {course.examAt ? (() => {
                    const days = Math.round((Date.parse(`${course.examAt}T00:00:00+08:00`) - Date.parse(`${today}T00:00:00+08:00`)) / 86_400_000);
                    const soon = days >= 0 && days <= 7;
                    return <p className={`pt-8 text-sm ${soon ? 'font-medium text-destructive' : 'text-ink-2'}`}>
                      考试时间：{course.examAt}，{days >= 0 ? `还剩 ${days} 天` : '已结束'}
                    </p>;
                  })() : null}
                  <p className="text-base leading-7">
                    {course.credits ? '' : course.creditCandidate !== undefined ? `冰岩参考 ${course.creditCandidate} 学分 · 待确认` : '暂无匹配学分'}
                    {course.status === 'in_progress' && leverage[course.id] > 0 ? <>
                      {course.credits ? '' : ' · '}每提高 <span className="text-[20px] font-medium tabular">1</span> 分，总加权{' '}
                      <span className="text-[20px] font-medium tabular">{signed(leverage[course.id] / 10)}</span>
                    </> : null}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {!course.credits && course.creditCandidate !== undefined ? (
                      <Button type="button" size="sm" variant="outline" disabled={confirmingCredit !== undefined}
                        onClick={() => void confirmReference(course)}>确认 {course.creditCandidate} 学分</Button>
                    ) : null}
                    {syncedId && connected ? (
                      <Button onClick={(event) => {
                        sheetTrigger.current = event.currentTarget;
                        setResource({ id: syncedId, name: course.name, mode: 'materials' });
                      }}>
                        {RESOURCE_LABEL.materials}
                      </Button>
                    ) : null}
                    <Button variant="outline" onClick={(event) => {
                      sheetTrigger.current = event.currentTarget;
                      setEditor(course);
                    }}>
                      {course.score === null ? '录入成绩' : '编辑成绩'}
                    </Button>
                    {syncedId && connected ? (
                      <Button variant="outline" onClick={(event) => {
                        sheetTrigger.current = event.currentTarget;
                        setResource({ id: syncedId, name: course.name, mode: 'evaluation' });
                      }}>
                        {RESOURCE_LABEL.evaluation}
                      </Button>
                    ) : null}
                    {course.source === 'manual' ? <Button variant="ghost" aria-label={`删除 ${course.name} 的成绩`} onClick={() => {
                      setGradeError('');
                      void removeManualCourse(course.id).catch((cause) => setGradeError(describeError(cause)));
                    }}>删除成绩</Button> : null}
                    {course.credits > 0 ? <div className="ml-auto flex w-full max-w-[276px] items-center gap-2.5">
                      <span className="shrink-0 text-base leading-none text-ink-2">预估分</span>
                      <Slider aria-label={`${course.name}的预估分`} className="min-w-0 flex-1" min={0} max={100} step={1}
                        value={[expected]} onValueChange={([value]) => setExpectedScore(course.id, value)} />
                      <span className="w-7 shrink-0 text-right text-base leading-none font-medium tabular">{expected}</span>
                    </div> : null}
                  </div>
                </div>
              </details>
            </li>;
          })}</ul> : <EmptyState title="还没有在修课程" description="同步冰岩课表或手动录入课程后查看" />}
        </SectionCard>

        <SectionCard title={`已修课程 · ${completed.length} 门`} accent="course"
          actions={<Button size="sm" onClick={(event) => {
            sheetTrigger.current = event.currentTarget;
            setEditor('past');
          }}>添加已修课程</Button>}>
          {completed.length ? <ul className="divide-y">
            {completed.map((course) => (
              <li key={course.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-1 last:pb-1">
                <div className="min-w-0">
                  <p className="wrap-anywhere text-base leading-6 font-medium">{course.name}</p>
                  <p className="meta-zh mt-1 wrap-anywhere">{[course.instructor, course.term, course.code].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="flex max-w-full flex-wrap items-center gap-2 sm:gap-3">
                  {course.extracurricular ? <Badge variant="outline">课外必修</Badge> : null}
                  <span className="meta-zh tabular">{course.credits ? `${course.credits} 学分`
                    : course.creditCandidate !== undefined ? `冰岩参考 ${course.creditCandidate} 学分` : '学分待核对'}</span>
                  {!course.credits && course.creditCandidate !== undefined ? (
                    <Button type="button" size="sm" variant="outline" disabled={confirmingCredit !== undefined}
                      onClick={() => void confirmReference(course)}>确认学分</Button>
                  ) : null}
                  <span className="text-[20px] leading-none font-medium tabular">{course.gradeLabel ?? (course.score ?? '—')}</span>
                  <Button size="sm" variant="ghost" onClick={(event) => {
                    sheetTrigger.current = event.currentTarget;
                    setEditor(course);
                  }}>编辑成绩</Button>
                  <Button size="sm" variant="ghost" aria-label={`删除 ${course.name} 的成绩`} onClick={() => {
                    setGradeError('');
                    void removeManualCourse(course.id).catch((cause) => setGradeError(describeError(cause)));
                  }}>删除成绩</Button>
                </div>
              </li>
            ))}
          </ul> : <EmptyState title="还没有已修课程" description="录入成绩后可查看加权和推免认定" />}
        </SectionCard>
      </div>
      <div className="min-w-0 space-y-4">
        {connected ? <SectionCard title="冰岩连接" accent="course"><div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge>已连接</Badge>
          <span className="text-muted-foreground">{keyMasked} · 绑定于 {dateTime(updatedAt)}</span>
          <Button size="sm" variant="outline" disabled={bindingPending} onClick={() => void changeBinding()}>断开连接</Button>
          {error ? <p role="alert" className="text-destructive">{error}</p> : null}
        </div></SectionCard> : <SectionCard title="冰岩连接" description="连接后同步课表、已修课程和课程评价" accent="course">
          <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void changeBinding(key); }}>
            {status === 'expired' ? <StateBanner kind="warning" title="冰岩 Key 已失效" description="输入新 Key 重新连接" /> : null}
            <Label htmlFor="courses-key">冰岩 Key</Label>
            <div className="flex gap-2"><Input id="courses-key" required value={key} type="password" autoComplete="off"
              onChange={(event) => setKey(event.target.value)} /><Button disabled={bindingPending}>连接</Button></div>
            <a className="text-xs underline" href="https://open.bingyan.net/keys" target="_blank" rel="noreferrer">在冰岩开放平台申请 Key</a>
          </form>
          {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
        </SectionCard>}
        <SectionCard title="复习规划" accent="course" description={`按学分、提分空间和估计风险排序，目标 ${target.toFixed(1)} 分`}>
          {review.length ? <ul className="divide-y divide-line-strong">
            {review.map((item, index) => {
              const riskTone = item.risk === '高' ? 'text-destructive' : item.risk === '中' ? 'text-warning-ink' : 'text-ink-2';
              const longName = item.course.name.length > 10;
              return <li key={item.course.id} className="py-6 first:pt-1 last:pb-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-baseline gap-3">
                    <span className="meta-zh tabular text-ink-2">{String(index + 1).padStart(2, '0')}</span>
                    <span className={`min-w-0 font-medium ${longName ? 'text-base leading-6' : 'text-[20px] leading-7'}`}>{item.course.name}</span>
                  </div>
                  <span className="flex shrink-0 items-baseline gap-1 whitespace-nowrap">
                    <span className="meta-zh">建议投入</span>
                    <span className="text-[20px] leading-none font-medium tabular">{item.suggestedDays}</span>
                    <span className="text-sm text-ink-2">天</span>
                  </span>
                </div>
                <div className="mt-4 h-1.5 w-full bg-paper-2" aria-hidden="true">
                  <span className="block h-full bg-course" style={{ width: `${Math.max(4, item.priority)}%` }} />
                </div>
                <p className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-ink-2">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="tabular">{item.course.credits} 学分</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular">占本学期 {Math.round(item.weight * 100)}%</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular">估计 {item.estimate} 分</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular">提分空间 {item.room}</span>
                  </span>
                  <span className={`font-medium ${riskTone}`}>{item.risk}风险</span>
                </p>
              </li>;
            })}
          </ul> : <p className="text-sm text-muted-foreground">确认在修课程学分后可查看复习优先级</p>}
        </SectionCard>
      </div>
    </div>

    <Sheet open={editor !== undefined} onOpenChange={(open) => { if (!open) setEditor(undefined); }}>
      <SheetContent side="right" onCloseAutoFocus={restoreSheetFocus} className="w-full! max-w-[480px]! gap-0 p-0">
        <SheetHeader className="shrink-0 border-b pr-14">
          <SheetTitle>{editor === 'past' ? '添加已修课程' : editor && editor !== 'new' ? `编辑成绩 · ${editor.name}` : '添加课程'}</SheetTitle>
          <SheetDescription>在修课程和已确认成绩保存到账号</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <CourseEditor key={editor === undefined ? 'new' : typeof editor === 'string' ? editor : editor.id} course={editor && typeof editor !== 'string' ? editor : undefined} past={editor === 'past'} onDone={() => setEditor(undefined)} />
        </div>
      </SheetContent>
    </Sheet>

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
