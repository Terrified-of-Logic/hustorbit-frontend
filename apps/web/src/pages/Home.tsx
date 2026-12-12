import { useState } from 'react';
import { EyeOff } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { bonusTotal, compositeScore, presentCompetition, weightedScore, type CourseRecord } from '@hustorbit/rules';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { describeError } from '@/app/api';
import { useResource } from '@/app/resources';
import { useApp, useBingyan, useData, useProfile, semesterOfEnrollment } from '@/app/store';
import { readParticipated } from '@/app/participated';
import { ChatPanel } from '@/components/ChatPanel';
import { DashboardHero, DashboardLink, DashboardMetric, DashboardPanel } from '@/components/Dashboard';
import { StateBanner } from '@/components/common';
import { Button } from '@/components/ui/button';
import { score, shortDate } from '@/lib/format';
import { isOpen } from '@/modules/competitions/labels';
import { HomeAgenda, type HomeTodo } from './HomeAgenda';

type HomeCard = { id: string; type: 'competition' | 'material'; title: string; targetId: string; reason: string; dueDate?: string; url?: string };

interface HomeData {
  personalized: boolean;
  todos: HomeTodo[];
  cards: HomeCard[];
  progress?: { title: string; earned: number; inProgress: number; gap: number } | null;
}

const credit = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });

/** 按当前时间给出问候语。 */
function greeting(now: Date) {
  const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', hour: 'numeric', hour12: false }).format(now));
  if (hour < 6) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 13) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}
const workday = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' });
const weekdayName = new Intl.DateTimeFormat('zh-CN', { weekday: 'long', timeZone: 'Asia/Shanghai' });

function AcademicProgress({ progress, loading, courses }: { progress: HomeData['progress']; loading: boolean; courses: CourseRecord[] }) {
  const { target, profileRecord } = useApp();
  const { choices, items, details, policy, published, curriculum, assigned, modules, precision } = useAcademicCatalog();
  const semester = semesterOfEnrollment(profileRecord?.enrollmentYear);
  const counted = policyRecords(matchCurriculum(courses, curriculum, assigned, modules, semester), published, profileRecord?.enrollmentYear);
  const { weighted, countedCourses, countedCredits } = weightedScore(counted, policy);

  return (
    <DashboardPanel title="学业进度" accent="academic" action={<DashboardLink to="/app/academic">查看与推演</DashboardLink>}>
      {progress ? <>
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm">已修学分 <strong className="ml-1 text-[30px] font-semibold text-academic tabular-nums">{credit.format(progress.earned)}</strong></p>
          <p className="text-sm text-ink-2">{progress.gap ? `差 ${credit.format(progress.gap)} 学分` : '已达学分门槛'}</p>
        </div>
        <progress aria-label="已修学分进度" value={progress.earned} max={progress.earned + progress.gap || 1} className="dashboard-progress" />
        <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-2">
          <span>{progress.title}</span><span>在修 {credit.format(progress.inProgress)} 学分</span>
        </div>
      </> : <p className="text-sm text-ink-2">
        {loading || choices.loading || details.loading ? '正在读取学分…' : choices.error || details.error ? '培养方案读取失败'
          : details.data ? '暂无学分进度' : items.length > 1 ? '选择班型后查看进度' : '暂无适用培养方案'}
      </p>}
      <div className="mt-3 space-y-1 border-t border-line/45 pt-3 text-sm tabular-nums">
        <p className="flex flex-wrap gap-x-3">
          <span>已录入成绩加权 <strong className="text-academic">{score(weighted, precision)}</strong></span>
          <span>目标 <strong className="text-academic">{target}</strong></span>
        </p>
        <p className="text-xs text-ink-2">
          {weighted === null ? '暂无可计入的成绩' : `计入 ${countedCourses} 门 · ${credit.format(countedCredits)} 学分`}
        </p>
      </div>
    </DashboardPanel>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const { api, account, target, planningRevision, homeRevision, recommendationScope } = useApp();
  const { record } = useProfile();
  const catalog = useData();
  const { courses, status, feed, draftCourses, grades } = useBingyan();
  const home = useResource<HomeData>(api, '/home', `${recommendationScope}:${planningRevision}:${homeRevision}`);
  const hidden = useResource<{ items: string[] }>(api, account ? '/recommendations/hidden' : null, recommendationScope);
  const [error, setError] = useState('');
  const [hiding, setHiding] = useState<string>();
  const [hiddenOpen, setHiddenOpen] = useState(false);
  const cards = home.data?.cards ?? [];
  const competitions = cards.filter((card) => card.type === 'competition');
  const materials = cards.filter((card) => card.type === 'material');
  const { policy, published, curriculum, assigned, modules, precision } = useAcademicCatalog();
  const matched = matchCurriculum(courses, curriculum, assigned, modules, semesterOfEnrollment(record?.enrollmentYear));
  const current = matched.filter((course) => course.status === 'in_progress');
  const bonusItems = readParticipated(account?.id);
  const bonus = bonusTotal(bonusItems);
  const counted = policyRecords(matched, published, record?.enrollmentYear);
  const weighted = weightedScore(counted, policy);
  const composite = compositeScore(weighted.weighted, bonus);
  const courseLoading = feed.loading || draftCourses.loading || grades.loading;
  const courseError = feed.error ?? draftCourses.error ?? grades.error;
  const open = catalog.competitions.filter((item) => isOpen(presentCompetition(item, catalog.today))).length;
  const context = [record?.college, record?.major, record?.grade].filter(Boolean).join(' · ');

  async function hide(id: string) {
    setHiding(id);
    setError('');
    try {
      await api(`/recommendations/${encodeURIComponent(id)}/hide`, { method: 'POST' });
      home.reload();
      hidden.reload();
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setHiding(undefined);
    }
  }

  async function restore(id: string) {
    setHiding(id);
    setError('');
    try {
      await api(`/recommendations/${encodeURIComponent(id)}/hide`, { method: 'DELETE' });
      hidden.reload();
      home.reload();
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setHiding(undefined);
    }
  }

  /** 隐藏记录只存卡片 id，标题优先从本地赛事目录还原。 */
  function hiddenTitle(id: string) {
    if (id.startsWith('competition:')) {
      const editionID = id.slice('competition:'.length);
      return catalog.competitions.find((item) => item.id === editionID)?.name ?? '已隐藏的赛事推荐';
    }
    return '已隐藏的课程资料';
  }

  const hiddenItems = hidden.data?.items ?? [];

  function hideButton(card: HomeCard) {
    return <Button size="icon-sm" variant="ghost" className="text-ink-2" disabled={Boolean(hiding)}
      aria-label={`隐藏推荐 ${card.title}`} title="隐藏推荐" onClick={() => void hide(card.id)}><EyeOff /></Button>;
  }

  return (
    <div className="space-y-5 sm:space-y-10">
      <DashboardHero
        eyebrow={<>
          <span>{workday.format(new Date())}</span>
          <span>{weekdayName.format(new Date())}</span>
        </>}
        title={`${greeting(new Date())}，${account?.nickname ?? '同学'}`}
        seed={account?.nickname}
        context={context.split(' · ').filter(Boolean)}
      />

      {home.error ? <StateBanner kind="error" title="工作台读取失败" description={home.error}
        action={<Button size="sm" onClick={home.reload}>重试</Button>} /> : null}
      {error ? <p role="alert" className="text-sm text-destructive-ink">{error}</p> : null}

      <HomeAgenda today={catalog.today} courses={matched} todos={home.data?.todos ?? []}
        loading={courseLoading || (home.loading && !home.data)} failed={Boolean(courseError)} connected={status === 'connected'}
        weighted={courseError || courseLoading ? null : weighted.weighted} target={target} precision={precision}
        earned={home.data?.progress?.earned} inProgress={current.length} open={catalog.loading || catalog.error ? undefined : open} />

      <div className="dashboard-top">
        <DashboardPanel title="推免综合成绩" accent="home" className="dashboard-panel-stretch"
          icon={<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
            <path d="M5 0.2 6.35 3.55 9.9 3.8 7.15 6.1 8 9.55 5 7.7 2 9.55 2.85 6.1 0.1 3.8 3.65 3.55 Z"
              fill="var(--home)" />
          </svg>}
          action={<DashboardLink to="/app/academic">加权分析</DashboardLink>}>
          {composite ? <p className="flex flex-wrap items-baseline justify-center gap-x-2 gap-y-1 text-[clamp(24px,2.5vw,36px)] leading-none tabular-nums">
            <span>{score(weighted.weighted, precision)}</span>
            <span className="text-ink-2">× 0.9</span>
            <span className="text-ink-2">+</span>
            <span style={{ color: 'var(--competition)' }}>{composite.bonus}</span>
            <span className="text-ink-2">=</span>
            <span className="text-[clamp(30px,3vw,44px)] font-semibold">{composite.total.toFixed(2)}</span>
          </p> : <p className="text-sm text-ink-2">录入成绩后可查看</p>}
        </DashboardPanel>

        <div className="dashboard-squares" aria-label="工作台概览" role="group">
            <DashboardMetric square label="在修课程" value={courseLoading || courseError ? '—' : current.length} to="/app/courses" accent="course" />
            <DashboardMetric square label="已修学分" value={home.data?.progress ? credit.format(home.data.progress.earned) : '—'} to="/app/academic/curriculum" accent="academic" />
            <DashboardMetric square label="可报名" value={catalog.loading || catalog.error ? '—' : open} to="/app/competitions?view=all#open" accent="competition" />
        </div>
      </div>

      <div className="dashboard-columns">
        <div className="dashboard-column">
          <ChatPanel onExpand={() => navigate('/app/chat')} />
        </div>

        <div className="dashboard-column">

          <DashboardPanel title="在修课程" accent="course" className={current.length || materials.length || courseError ? '' : 'max-[860px]:hidden'}
            action={<DashboardLink to="/app/courses">全部课程</DashboardLink>}>
            {courseError ? <p role="alert" className="text-sm text-destructive-ink">{courseError}
              <Button size="sm" variant="outline" onClick={() => { feed.reload(); grades.reload(); draftCourses.reload(); }}>重试</Button></p> : null}
            {courseLoading && !current.length ? <p role="status" className="text-sm text-ink-2">正在读取课程…</p> : null}
            {!courseLoading && !courseError && !current.length ? <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-ink-2">{status === 'connected' && feed.data && !feed.data.term ? '冰岩还没同步课表' : '暂无在修课程'}</p>
              <DashboardLink to="/app/courses">{status === 'connected' ? '录入课程' : '连接冰岩或录入课程'}</DashboardLink>
            </div> : null}
            {current.length ? <ul className="dashboard-list">{current.slice(0, 4).map((course) => <li key={course.id} className="dashboard-row">
              <Link className="inline-flex min-h-11 items-center font-medium hover:underline" to={`/app/courses?course=${encodeURIComponent(course.id)}`}>{course.name}</Link>
              <span className="shrink-0 text-ink-2">{course.credits ? `${course.credits} 学分` : course.creditCandidate !== undefined ? `参考 ${course.creditCandidate} 学分` : '暂无匹配学分'}</span>
            </li>)}</ul> : null}
            {materials.length ? <div className="mt-4 border-t border-line/45 pt-3">
              <h3 className="mb-1 text-sm font-semibold">本学期资料</h3>
              <ul className="dashboard-list">{materials.map((card) => <li key={card.id} className="dashboard-row">
                {card.url ? <a className="font-medium underline-offset-4 hover:underline" href={card.url} target="_blank" rel="noreferrer">{card.title}</a>
                  : <Link className="font-medium hover:underline" to="/app/courses">{card.title}</Link>}
                {hideButton(card)}
              </li>)}</ul>
            </div> : null}
          </DashboardPanel>

          <div className="max-[860px]:hidden"><AcademicProgress progress={home.data?.progress} loading={home.loading && !home.data} courses={courses} /></div>
          <details className="dashboard-panel px-4 min-[860px]:hidden">
            <summary className="disclosure-summary">推免综合成绩估算</summary>
            <p className="pb-4 text-sm tabular-nums">{composite ? `当前加权 ${score(weighted.weighted, precision)} × 0.9 + 竞赛加分 ${composite.bonus} = ${composite.total.toFixed(2)}` : '录入成绩后可查看'}
              <Link className="block py-3 text-brand-deep underline" to="/app/recommendation">核对学院认定口径</Link>
            </p>
          </details>

          {catalog.crawledAt ? <p className="meta-zh min-[860px]:hidden">赛事数据截至 {shortDate(catalog.crawledAt)}</p> : null}
          <DashboardPanel title={home.data?.personalized ? '推荐比赛' : '可报名比赛'} accent="competition"
            action={<DashboardLink to="/app/competitions?view=all">全部比赛</DashboardLink>}>
            {home.loading && !home.data ? <p role="status" className="text-sm text-ink-2">正在读取比赛…</p> : null}
            {home.data && !competitions.length ? <p className="text-sm text-ink-2">暂无可报名的加分相关赛事</p> : null}
            {competitions.length ? <ul className="dashboard-list">{competitions.map((card) => (
              <li key={card.id} className="dashboard-row">
                <div className="min-w-0">
                  <Link className="font-medium hover:underline" to={`/app/competitions?detail=${encodeURIComponent(card.targetId)}`}>{card.title}</Link>
                  {home.data?.personalized && card.reason ? <p className="text-ink-2">{card.reason}</p> : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {card.dueDate ? <span className="text-ink-2">{shortDate(card.dueDate)} 截止</span> : null}
                  {hideButton(card)}
                </div>
              </li>
            ))}</ul> : null}
            {hiddenItems.length ? <div className="mt-3 border-t border-line/45 pt-3 text-sm">
              <button type="button" aria-expanded={hiddenOpen}
                className="text-ink-2 underline-offset-4 hover:text-ink hover:underline"
                onClick={() => setHiddenOpen((open) => !open)}>
                {hiddenItems.length} 条推荐已隐藏{hiddenOpen ? ' · 收起' : ' · 恢复'}
              </button>
              {hiddenOpen ? <ul className="mt-2 space-y-1">
                {hiddenItems.map((id) => <li key={id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-ink-2">{hiddenTitle(id)}</span>
                  <Button size="sm" variant="ghost" disabled={hiding === id} onClick={() => void restore(id)}>恢复</Button>
                </li>)}
              </ul> : null}
            </div> : null}
          </DashboardPanel>
        </div>
      </div>
    </div>
  );
}
