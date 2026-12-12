import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, Ellipsis, Trash2 } from 'lucide-react';
import { DEFAULT_EXPECTED, type CourseRecord, type ReviewItem } from '@hustorbit/rules';
import { describeError, type Binding } from '@/app/api';
import { useApp } from '@/app/store';
import { cn } from 'cn';
import { ConfirmDialog } from '@/components/common';
import { ScoreControl } from '@/components/ScoreControl';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { signed } from '@/lib/format';
import { semesterLabel } from './CourseEditor';

export const RESOURCE_LABEL = { evaluation: '课程评价', materials: '1037wiki 资料' } as const;
export type Resource = { id: string; name: string; mode: keyof typeof RESOURCE_LABEL };

interface Actions {
  status: Binding['status'];
  removeManualCourse: (id: string) => Promise<void>;
  dismissCourse: (id: string) => Promise<void>;
  confirmCatalogCredits: (id: string, credits: number) => Promise<void>;
  setExpectedScore: (id: string, value: number) => void;
  edit: (course: CourseRecord, trigger: HTMLButtonElement) => void;
  showResource: (resource: Resource, trigger: HTMLButtonElement) => void;
  onDeleted: (course: CourseRecord) => void;
}

function CourseActions({ course, actions }: { course: CourseRecord; actions: Actions }) {
  const menu = useRef<HTMLButtonElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { syncedId, name } = course;
  const resources = syncedId && !syncedId.startsWith('manual-') && actions.status === 'connected';
  const removable = true;
  const current = course.status === 'in_progress';
  const removeLabel = current ? '删除课程' : '删除成绩';
  const { personalization, consent } = useApp();
  const subject = personalization && consent?.shareCourses ? `《${name}》` : '这门课';
  const prompt = current
    ? `请帮我安排${subject}的复习计划。${personalization && consent?.shareSchedule && course.examAt ? `课表考试日期为 ${course.examAt}。` : ''}`
    : `请帮我梳理${subject}的核心知识和后续学习建议。`;

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (course.source === 'manual') await actions.removeManualCourse(course.gradeId ?? course.id);
      else await actions.dismissCourse(course.id);
      setConfirm(false);
      actions.onDeleted(course);
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  function resource(mode: Resource['mode']) {
    if (syncedId && menu.current) actions.showResource({ id: syncedId, name, mode }, menu.current);
  }
  // 没有冰岩课程编号（手动添加）时，1037wiki 用课程名直接搜。
  // 搜索词去掉（一）（B）（上）这类学期/班型后缀，只留课程本名。
  const wikiKeyword = name
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[（(].*$/, '')
    .trim()
    .replace(/[上下]$/, '')
    .trim() || name;
  const wikiSearch = `https://1037.wiki/search?q=${encodeURIComponent(wikiKeyword)}`;

  return <div className="flex flex-wrap items-center gap-1">
    <Button size="sm" variant={course.score == null ? 'default' : 'outline'} onClick={(event) => actions.edit(course, event.currentTarget)}>
      {course.score == null ? '录入成绩' : '编辑成绩'}
    </Button>
    {resources ? <Button size="sm" variant="outline" onClick={() => resource('materials')}>1037wiki</Button>
      : <Button size="sm" variant="outline" asChild><a href={wikiSearch} target="_blank" rel="noreferrer">1037wiki</a></Button>}
    {current ? <Button size="sm" variant="ghost" asChild><Link to="/app/chat" state={{ prompt }}>问星伴</Link></Button> : null}
    {resources || removable || !current ? <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={menu} size="icon-sm" variant="ghost" aria-label={`${name} · 更多操作`}><Ellipsis aria-hidden="true" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {!current ? <DropdownMenuItem asChild><Link to="/app/chat" state={{ prompt }}>问星伴</Link></DropdownMenuItem> : null}
        {resources ? <DropdownMenuItem onSelect={() => resource('evaluation')}>{RESOURCE_LABEL.evaluation}</DropdownMenuItem> : null}
        {removable ? <>
          {!current || resources ? <DropdownMenuSeparator /> : null}
          <DropdownMenuItem variant="destructive" onSelect={() => { setError(''); setConfirm(true); }}><Trash2 />{removeLabel}</DropdownMenuItem>
        </> : null}
      </DropdownMenuContent>
    </DropdownMenu> : null}
    {confirm ? <ConfirmDialog open busy={busy} title={`${removeLabel} · ${name}？`}
      description={(course.source === 'manual'
        ? (current ? '这门手动添加的在修课程将从课程列表、复习规划和加权推演中移除。'
          : '将删除这条成绩并重新计算学分进度和加权。冰岩同步或培养方案推断的课程可能再次显示为未录成绩。')
        : '这门课将从课程列表、复习规划和加权推演中移除；冰岩同步的原始数据不受影响。')
        + '此操作不可撤销。' + (error ? `删除失败：${error}` : '')}
      confirmLabel={busy ? '删除中…' : error ? '重试删除' : removeLabel} onCancel={() => { if (!busy) setConfirm(false); }} onConfirm={() => void remove()} /> : null}
  </div>;
}

function ConfirmCredits({ course, actions }: { course: CourseRecord; actions: Actions }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { syncedId, creditCandidate } = course;
  if (course.credits || !syncedId || creditCandidate === undefined) return null;
  async function confirm(id: string, value: number) {
    setBusy(true);
    setError('');
    try { await actions.confirmCatalogCredits(id, value); }
    catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-2 text-sm">
    <span className="text-ink-2">冰岩课程库参考</span>
    <Button size="sm" variant="outline" disabled={busy} onClick={() => void confirm(syncedId, creditCandidate)}>
      {busy ? '确认中…' : error ? '重试确认' : '确认'} {creditCandidate} 学分
    </Button>
    {error ? <p role="alert" className="w-full wrap-anywhere text-destructive">{error}</p> : null}
  </div>;
}

export function CourseRow({ course, actions, today, review, leverage = 0 }: {
  course: CourseRecord; actions: Actions; today: string; review?: ReviewItem; leverage?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const { localData } = useApp();
  const metadata = [course.instructor, semesterLabel(course.term), course.code].filter(Boolean).join(' · ');
  const category = course.extracurricular ? '课外必修' : course.categoryKnown === false ? '类别待核对' : course.category;
  const credits = course.credits > 0 ? <span className="shrink-0 font-medium whitespace-nowrap tabular">{course.credits} 学分</span>
    : <span className="text-sm font-medium text-warning-ink">{course.creditCandidate !== undefined ? '待确认学分' : '学分待核对'}</span>;
  const title = <span className="min-w-0 flex-1 wrap-anywhere text-base font-semibold">{course.name}</span>;
  const id = `course-${course.id}`;

  if (course.status === 'completed') return <li id={id} tabIndex={-1}
    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4 first:pt-1 last:pb-1 focus:bg-course-soft">
    <div className="min-w-0 flex-[1_1_13rem] space-y-1">
      <div className="flex items-baseline justify-between gap-2">{title}
        {course.score != null || course.gradeLabel ? <span className="shrink-0 text-xl font-medium tabular">{course.gradeLabel || `${course.score} 分`}</span> : null}
      </div>
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-2">{credits}<span>{category}</span>
        {course.assumed ? <span>培养方案推断</span> : null}{course.retake ? <span>重修</span> : null}
      </p>
      {metadata ? <p className="meta-zh wrap-anywhere">{metadata}</p> : null}
      <ConfirmCredits course={course} actions={actions} />
    </div>
    <CourseActions course={course} actions={actions} />
  </li>;

  const days = course.examAt ? (Date.parse(course.examAt) - Date.parse(today)) / 86_400_000 : undefined;
  const soon = days !== undefined && days >= 0 && days <= 7;
  const urgent = review && (review.risk === '高' || (review.room > 0 && (review.priority >= 30 || (soon && review.suggestedDays >= days))));
  return <li id={id}>
    <div className={cn('border bg-paper', expanded ? 'border-course/50' : 'border-line')}>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded((open) => !open)}
        className="disclosure-summary min-h-14 w-full border-0 bg-transparent px-3 py-3 text-left text-base sm:px-4">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">{title}{credits}</span>
          {soon || urgent ? <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
            {soon ? <span className="text-destructive-ink">{days === 0 ? '今天考试' : `${days} 天后考试`} · {course.examAt?.slice(5)}</span> : null}
            {urgent && review ? <span className="text-warning-ink">优先复习 · 建议 {review.suggestedDays} 天</span> : null}
          </span> : null}
        </span>
        <ChevronDown aria-hidden className={cn('disclosure-chevron size-4 shrink-0 text-ink-2', expanded && 'rotate-180')} />
      </button>
      <div className={cn('course-collapse', expanded && 'course-collapse-open')}>
        <div className="course-collapse-inner">
          <div className="space-y-3 border-t border-line p-3 sm:p-4">
        <p className="wrap-anywhere text-sm text-ink-2">{[category, metadata].filter(Boolean).join(' · ')}</p>
        {course.examAt ? <p className={soon ? 'text-destructive' : 'text-ink-2'}>考试时间：{course.examAt}{days !== undefined && days < 0 ? '（已结束）' : ''}</p> : null}
        {course.credits ? <>
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-1"><span className="text-base font-medium">预估分</span>
              <span className="meta-zh">仅保存在本机</span></div>
            <ScoreControl label={`${course.name}的预估分`} value={localData.expected[course.id] ?? course.expectedScore ?? DEFAULT_EXPECTED} integer
              onChange={(value) => actions.setExpectedScore(course.id, value)} />
          </div>
          {leverage > 0 ? <p className="text-sm text-ink-2">每提高
            <span className="mx-1 text-base font-semibold tabular-nums text-ink">1</span>分，预计总加权
            <span className="ml-1.5 text-base font-semibold tabular-nums" style={{ color: 'var(--academic)' }}>{signed(leverage / 10)}</span>
          </p> : null}
        </> : course.creditCandidate !== undefined ? <ConfirmCredits course={course} actions={actions} />
          : <p className="text-sm text-ink-2">暂无匹配学分，录入成绩时可填写。</p>}
            <CourseActions course={course} actions={actions} />
          </div>
        </div>
      </div>
    </div>
  </li>;
}
