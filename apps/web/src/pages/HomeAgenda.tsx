import { useState } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { diffDays, type CourseRecord } from '@hustorbit/rules';
import type { StudentNotification } from '@/app/api';
import { Button } from '@/components/ui/button';
import { score, shortDate } from '@/lib/format';
import { notificationLink } from './Notifications';

export type HomeTodo = Pick<StudentNotification, 'eventId' | 'eventType' | 'targetId' | 'title' | 'dueDate'>;

type Action = {
  id: string;
  title: string;
  label: string;
  to: string;
  action: string;
  priority: number;
  days?: number;
};

const eventLabels = {
  task_due: ['备战任务', '查看任务'],
  favorite_deadline_soon: ['报名截止', '核对报名'],
  deadline_changed: ['官方节点有变更', '核对节点'],
  recognition_changed: ['学院认定有变更', '核对认定'],
};

function dueLabel(days: number) {
  if (days < 0) return `逾期 ${-days} 天`;
  return days === 0 ? '今天' : days === 1 ? '明天' : `${days} 天后`;
}

function agendaItems(today: string, courses: CourseRecord[], todos: HomeTodo[]) {
  const items: Action[] = [];
  for (const { eventId, eventType, targetId, title, dueDate } of todos) {
    const [label, action] = eventLabels[eventType];
    const deadline = eventType === 'task_due' || eventType === 'favorite_deadline_soon';
    const days = deadline && dueDate ? diffDays(dueDate, today) : undefined;
    items.push({ id: `${eventType}:${eventId}`, days, action, to: notificationLink(eventType, targetId),
      label: days === undefined ? label : `${dueLabel(days)} · ${label}`,
      title: eventType === 'favorite_deadline_soon' ? title.replace(/报名即将截止$/, '') : title,
      priority: days === undefined ? 3 : days >= 0 && days <= 1 ? 0 : days < 0 ? 1 : 2 });
  }
  let missingCredit = 0;
  let missingScore = 0;
  for (const course of courses) {
    if (course.status === 'in_progress' && course.examAt) {
      const days = diffDays(course.examAt, today);
      if (days >= 0 && days <= 7) items.push({
        id: course.id, days, priority: days <= 1 ? 0 : 2,
        label: `${dueLabel(days)}考试 · ${shortDate(course.examAt)}`, title: course.name,
        action: '查看考试与课程', to: `/app/courses?course=${encodeURIComponent(course.id)}`,
      });
    }
    if (course.assumed) continue;
    if (!course.credits) missingCredit++;
    if (course.status === 'completed' && course.score === null && !course.gradeLabel) missingScore++;
  }
  if (missingCredit) {
    const first = courses.find((course) => !course.assumed && !course.credits)!;
    items.push({ id: 'credits', priority: 4, label: '学分待核对', title: `${missingCredit} 门课程尚未确认学分`, action: '核对学分',
      to: `/app/courses?tab=${first.status === 'completed' ? 'completed' : 'current'}&course=${encodeURIComponent(first.id)}` });
  }
  if (missingScore) items.push({ id: 'scores', priority: 4, label: '成绩待补录', title: `${missingScore} 门已修课缺少成绩`, action: '补录成绩', to: '/app/courses?tab=completed' });
  return items.sort((a, b) => a.priority - b.priority || (a.days ?? 0) - (b.days ?? 0));
}

interface Props {
  today: string;
  courses: CourseRecord[];
  todos: HomeTodo[];
  loading: boolean;
  failed: boolean;
  connected: boolean;
  weighted: number | null;
  target: number;
  precision: number;
  earned?: number;
  inProgress: number;
  open?: number;
}

export function HomeAgenda({ today, courses, todos, loading, failed, connected, weighted, target, precision, earned, inProgress, open }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [next, ...later] = agendaItems(today, courses, todos);
  const gap = weighted === null ? null : Number((target - weighted).toFixed(precision));
  const newUser = !courses.some((course) => !course.assumed) && !failed && !loading;
  const focus = next ?? (newUser ? {
    label: '从课程开始', title: '录入第一门课，看看离目标还有多远', to: '/app/courses?add=new', action: '添加课程',
  } : {
    label: '学业目标', title: gap === null ? '用在修课程试算本学期加权' : gap > 0 ? `距离目标 ${target} 还差 ${score(gap, precision)} 分` : `当前加权已达到目标 ${target}`,
    to: '/app/academic', action: '去推演',
  });
  return <div className="space-y-4 min-[860px]:hidden">
    {loading && !next ? <p role="status" className="py-3 text-sm text-ink-2">正在整理近期事项…</p> : null}
    {next || (!loading && (!failed || courses.length)) ? <section aria-label="优先事项" className="dashboard-panel border-l-4! border-l-warning! p-4">
      <p className={`text-sm font-medium ${next?.days !== undefined && next.days <= 1 ? 'text-destructive-ink' : 'text-ink-2'}`}>{focus.label}</p>
      <h2 className="mt-1 text-xl leading-snug font-semibold wrap-anywhere">{focus.title}</h2>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button asChild size="lg" className="flex-1"><Link to={focus.to}>{focus.action}<ArrowRight /></Link></Button>
        {newUser && !next && !connected ? <Button asChild variant="outline" size="lg"><Link to="/app/courses?tab=sync">连接冰岩</Link></Button> : null}
      </div>
    </section> : null}
    {newUser && next ? <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" className="flex-1"><Link to="/app/courses?add=new">添加第一门课</Link></Button>
      {!connected ? <Button asChild variant="outline"><Link to="/app/courses?tab=sync">连接冰岩</Link></Button> : null}
    </div> : null}
    {later.length ? <section aria-label="接下来" className="dashboard-panel px-4 py-1">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 className="font-semibold">接下来</h2>
        {later.length > 2 ? <Button variant="link" size="sm" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? '收起事项' : `查看全部 ${later.length} 项`}</Button> : null}
      </div>
      <ul className="divide-y divide-line/45 border-t border-line/45">{(expanded ? later : later.slice(0, 2)).map((item) => <li key={item.id}>
        <Link to={item.to} className="flex min-h-14 items-center justify-between gap-3 py-2">
          <span className="min-w-0"><span className="block font-medium">{item.title}</span>
            <span className={`text-sm ${item.days !== undefined && item.days <= 1 ? 'text-destructive-ink' : 'text-ink-2'}`}>{item.label}</span></span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-2" />
        </Link>
      </li>)}</ul>
    </section> : null}
    <section className="dashboard-panel px-4" aria-label="我的进度">
      <Link to="/app/academic" className="flex flex-wrap items-center justify-between gap-2 py-3">
        <span><span className="block text-sm text-ink-2">当前加权 · 目标 {target}</span>
          <strong className="text-2xl font-semibold text-academic tabular-nums">{score(weighted, precision)}</strong></span>
        <span className="flex items-center gap-1 text-sm text-academic">{gap === null ? '查看加权分析' : gap > 0 ? `差 ${score(gap, precision)} 分 · 推演` : '已达标 · 推演'}<ChevronRight aria-hidden className="size-4" /></span>
      </Link>
      <div className="grid grid-cols-3 divide-x divide-line/45 border-t border-line/45 py-3 text-center text-sm text-ink-2">
        <Link to="/app/courses">在修课程<strong className="block text-lg text-course tabular-nums">{loading || failed ? '—' : inProgress}</strong></Link>
        <Link to="/app/academic/curriculum">已修学分<strong className="block text-lg text-academic tabular-nums">{earned ?? '—'}</strong></Link>
        <Link to="/app/competitions?view=all#open">可报名<strong className="block text-lg text-competition tabular-nums">{open ?? '—'}</strong></Link>
      </div>
    </section>
  </div>;
}
