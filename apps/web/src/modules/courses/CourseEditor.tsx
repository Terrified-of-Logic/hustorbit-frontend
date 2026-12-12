import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { CourseCategory, CourseRecord } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { findCurriculumCourse, useAcademicCatalog } from '@/app/academic-data';
import { currentTerm, useBingyan, useProfile, type ManualCourseInput } from '@/app/store';
import { ConfirmDialog, DisclosureSummary } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { CREDIT_SOURCES } from './CourseResources';

const categories: CourseCategory[] = ['必修', '限选', '任选', '实践'];
const categoryOptions = categories.map((value) => ({ value, label: value }));
export type EditorTarget = CourseRecord | 'current' | 'completed';

export function semesterLabel(term?: string) {
  if (!term || !/^\d{4}[12]$/.test(term)) return term ?? '';
  const year = Number(term.slice(0, 4));
  return `${year}–${year + 1} 学年 · 第${term[4] === '1' ? '一' : '二'}学期`;
}

function semesterOptions(current: string, selected: string, enrollmentYear?: number) {
  const year = Number(current.slice(0, 4));
  const first = Math.min(year - 6, enrollmentYear ?? year);
  const options = [];
  for (let y = year + 1; y >= first; y--) {
    for (const value of [`${y}2`, `${y}1`]) {
      options.push({ value, label: semesterLabel(value) + (current === value ? '（本学期）' : '') });
    }
  }
  if (!options.some(({ value }) => value === selected)) options.unshift({ value: selected, label: semesterLabel(selected) });
  return options;
}

interface Draft {
  completed: boolean;
  term: string;
  name: string;
  code: string;
  credits: string;
  category: CourseCategory | '';
  score: string;
  gradeLabel: string;
  instructor: string;
  gradedOn: string;
  retake: boolean;
}

function initialDraft(completed: boolean, term: string, course?: CourseRecord): Draft {
  return {
    completed, term, name: course?.name ?? '', code: course?.code ?? '',
    credits: course?.credits ? String(course.credits) : '',
    category: course?.categoryKnown === false ? '' : course?.category ?? '必修',
    score: course?.score == null ? '' : String(course.score), gradeLabel: course?.gradeLabel ?? '',
    instructor: course?.instructor ?? '', gradedOn: course?.gradedOn ?? '', retake: course?.retake ?? false,
  };
}

export function CourseEditor({ target, feedback, onClose, onSaved, restoreFocus }: {
  target: EditorTarget;
  feedback: string;
  onClose: () => void;
  onSaved: (name: string, completed: boolean, more: boolean) => void;
  restoreFocus: (event: Event) => void;
}) {
  const course = typeof target === 'string' ? undefined : target;
  const { addManualCourse, saveGrade } = useBingyan();
  const { published, curriculum } = useAcademicCatalog();
  const { record } = useProfile();
  const year = record?.enrollmentYear;
  const now = currentTerm();
  const [initial, setInitial] = useState(() => {
    const semester = course?.semester;
    const inferred = year && semester && course?.assumed ? `${year + Math.floor((semester - 1) / 2)}${semester % 2 ? 1 : 2}` : now;
    return initialDraft(target !== 'current', course?.term || inferred, course);
  });
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const { name, credits, code, category, score, gradeLabel, term, completed, instructor, gradedOn, retake } = draft;
  const dirty = (Object.keys(initial) as (keyof Draft)[]).some((field) => draft[field] !== initial[field]);
  const terms = useMemo(() => semesterOptions(now, initial.term, year), [now, initial.term, year]);
  const matched = useMemo(() => findCurriculumCourse(curriculum, name, code.trim()), [curriculum, name, code]);
  // 添加课程时，输入课程名就从培养方案里给候选，选中后自动带出代码、学分和类别。
  const [nameFocused, setNameFocused] = useState(false);
  const candidates = useMemo(() => {
    const query = name.normalize('NFKC').replace(/\s/g, '').toLowerCase();
    if (query.length < 1) return [];
    return curriculum.courses
      .filter((item) => `${item.name} ${item.code}`.normalize('NFKC').replace(/\s/g, '').toLowerCase().includes(query))
      .sort((a, b) => (a.semester || 99) - (b.semester || 99) || a.name.localeCompare(b.name, 'zh'))
      .slice(0, 8);
  }, [curriculum.courses, name]);
  const original = course !== undefined && name === course.name && code === course.code;
  const planCredits = matched?.credits || (original && course.creditSource === 'curriculum' ? course.credits : undefined);
  const source = original && course.creditSource ? CREDIT_SOURCES[course.creditSource] : undefined;
  const reference = original && !course.credits ? course.creditCandidate : undefined;
  const gradeLabels = Object.keys(published?.gradeScaleValues ?? {});
  if (initial.gradeLabel && !gradeLabels.includes(initial.gradeLabel)) gradeLabels.push(initial.gradeLabel);

  useEffect(() => {
    if (!dirty && !busy) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);

  function update(fields: Partial<Draft>) {
    setDraft((previous) => ({ ...previous, ...fields }));
    setError('');
  }

  function close() {
    if (busy) return;
    if (dirty) setDiscard(true);
    else onClose();
  }

  function focusFirst() {
    const element = form.current;
    if (!element) return;
    element.scrollTop = 0;
    element.querySelector<HTMLElement>(!course ? '#course-name' : course.gradeLabel ? '#course-grade-label' : '#course-score')?.focus({ preventScroll: true });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setError('请填写课程名');
      form.current?.querySelector<HTMLInputElement>('#course-name')?.focus();
      return;
    }
    if (!category) {
      setError('请核对并选择课程类别');
      document.getElementById('course-category')?.focus();
      return;
    }
    const more = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'more';
    const input: ManualCourseInput = {
      name: name.trim(), category, term, credits: planCredits ?? Number(credits), courseCode: matched?.code || code.trim(),
      courseId: course?.syncedId ?? (course?.id.startsWith('manual-') ? course.id : undefined),
      score: completed && !gradeLabel ? Number(score) : null,
      ...(completed && { gradeLabel, gradedOn, instructor, retake }),
    };
    setBusy(true);
    setError('');
    try {
      if (course?.gradeId) await saveGrade(input, course.gradeId);
      else await addManualCourse(input);
      if (more) {
        const next = initialDraft(completed, term);
        setInitial(next);
        setDraft(next);
        requestAnimationFrame(focusFirst);
      }
      onSaved(input.name, completed, more);
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  const nameField = (withCandidates: boolean) => <div className="space-y-1">
    <Label className="flex flex-col items-start" htmlFor="course-name">课程名
      <Input id="course-name" required maxLength={50} value={name} autoComplete="off"
        onFocus={() => setNameFocused(true)} onBlur={() => window.setTimeout(() => setNameFocused(false), 120)}
        onChange={(event) => { update({ name: event.target.value }); setNameFocused(true); }} />
    </Label>
    {withCandidates && nameFocused && candidates.length ? <ul aria-label="培养方案课程候选"
      className="max-h-56 divide-y divide-line overflow-y-auto border border-line bg-card">
      {candidates.map((item) => <li key={item.code || item.name}>
        <button type="button" className="flex w-full items-baseline justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-course-soft"
          onMouseDown={(event) => {
            event.preventDefault();
            update({ name: item.name, code: item.code, credits: String(item.credits), category: item.category });
            setNameFocused(false);
          }}>
          <span className="min-w-0 wrap-anywhere">{item.name}</span>
          <span className="meta-zh shrink-0">{item.semester ? `第 ${item.semester} 学期 · ` : ''}{item.credits} 学分 · {item.category}</span>
        </button>
      </li>)}
    </ul> : null}
  </div>;

  return <Sheet open onOpenChange={(open) => { if (!open) close(); }}>
    <SheetContent side="right" className="w-full! max-w-[480px]! gap-0 p-0" onCloseAutoFocus={restoreFocus}
      onOpenAutoFocus={(event) => { event.preventDefault(); focusFirst(); }}>
      <SheetHeader className="shrink-0 border-b pr-14">
        <SheetTitle>{course ? `${course.score == null ? '录入' : '编辑'}成绩 · ${course.name}` : '添加课程'}</SheetTitle>
        <SheetDescription>{completed ? '保存后计入已修课程，加权按适用规则计算。' : '先记入在修课程，出分后再录入成绩。'}</SheetDescription>
      </SheetHeader>
      <form ref={form} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pt-4" onSubmit={submit}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            if (!busy && !discard) event.currentTarget.requestSubmit();
          }
        }}>
        {feedback ? <p role="status" className="bg-course-soft p-3 text-course-ink">{feedback}</p> : null}
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          {!course ? <fieldset className="grid min-w-0 grid-cols-2 gap-2">
            <legend className="mb-2 font-medium">课程状态</legend>
            {['在修课程', '已修课程'].map((label, index) => <Label key={label}
              className="min-h-11 cursor-pointer justify-center border border-line has-checked:border-course has-checked:bg-course-soft has-focus-visible:ring-2 has-focus-visible:ring-ring">
              <input type="radio" name="course-status" className="size-4 accent-course" checked={completed === Boolean(index)}
                onChange={() => update({ completed: Boolean(index) })} />{label}
            </Label>)}
          </fieldset> : null}
          {!course ? nameField(true) : null}
          {completed ? <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Label htmlFor="course-score" className="flex flex-col items-start">成绩（百分制）
              <Input id="course-score" required={!gradeLabel} disabled={Boolean(gradeLabel)} type="number" inputMode="decimal"
                min={0} max={100} step="any" placeholder={gradeLabel ? '已选择等级' : '0–100'}
                value={gradeLabel ? published?.gradeScaleValues?.[gradeLabel] ?? '' : score} onChange={(event) => update({ score: event.target.value })} />
            </Label>
            {gradeLabels.length ? <div className="min-w-0 space-y-2">
              <Label htmlFor="course-grade-label">等级成绩</Label>
              <FieldSelect id="course-grade-label" label="等级成绩" value={gradeLabel} onChange={(value) => update({ gradeLabel: value })}
                options={[{ value: '', label: '填写百分制' }, ...gradeLabels.map((label) => ({ value: label, label }))]} />
            </div> : null}
          </div> : null}
          {course ? nameField(false) : null}
          <div className="grid min-w-0 grid-cols-2 gap-3">
            <Label htmlFor="course-credits" className="flex min-w-0 flex-col items-start">学分
              <Input id="course-credits" type="number" inputMode="decimal" min={0.01} max={60} step="any" required
                aria-describedby="course-credit-source" readOnly={planCredits !== undefined} value={planCredits ?? credits}
                onChange={(event) => update({ credits: event.target.value })} />
            </Label>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="course-category">类别</Label>
              <FieldSelect id="course-category" label="类别" value={category} placeholder="请选择"
                onChange={(value) => update({ category: value as CourseCategory })} options={categoryOptions} />
            </div>
            <p id="course-credit-source" className="col-span-2 text-sm text-ink-2">
              {planCredits !== undefined ? '学分来自培养方案，已自动填写并锁定。'
                : reference !== undefined ? `冰岩课程库参考 ${reference} 学分，请核对后填写。`
                  : original && initial.credits && credits === initial.credits ? `学分来源：${source ?? (course.gradeId ? '成绩记录' : '手动录入')}`
                    : '手动填写学分，以教务系统为准。'}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="course-term">学期</Label>
            <FieldSelect id="course-term" label="学期" value={term} onChange={(value) => update({ term: value })} options={terms} />
          </div>
          <details className="space-y-3 border border-line p-2" open={Boolean(initial.code || initial.instructor || initial.gradedOn || initial.retake)}>
            <DisclosureSummary className="min-h-11">{completed ? '课程代码、教师、出分日期与重修' : '课程代码（选填）'}</DisclosureSummary>
            <div className="grid min-w-0 gap-3 p-1 sm:grid-cols-2">
              <Label className="flex flex-col items-start">课程代码<Input value={code} onChange={(event) => update({ code: event.target.value })} /></Label>
              {completed ? <>
                <Label className="flex flex-col items-start">教师<Input maxLength={80} value={instructor} onChange={(event) => update({ instructor: event.target.value })} /></Label>
                <Label className="flex min-w-0 flex-col items-start">出分日期<Input type="date" value={gradedOn} onChange={(event) => update({ gradedOn: event.target.value })} /></Label>
                <Label className="min-h-11"><input type="checkbox" className="size-4" checked={retake} onChange={(event) => update({ retake: event.target.checked })} />重修</Label>
              </> : null}
            </div>
          </details>
        </fieldset>
        <div className="mobile-form-footer space-y-2 pb-4">
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="flex-1" disabled={busy}>{busy ? '保存中…' : error ? '重试保存' : course ? '保存成绩' : '保存'}</Button>
            {!course ? <Button type="submit" variant="outline" value="more" disabled={busy}>保存并继续添加</Button> : null}
          </div>
        </div>
      </form>
      <ConfirmDialog open={discard} title="放弃未保存的修改？" description="本次填写的内容将丢失，已保存的课程不受影响。"
        confirmLabel="放弃修改" onCancel={() => setDiscard(false)} onConfirm={onClose} />
    </SheetContent>
  </Sheet>;
}
