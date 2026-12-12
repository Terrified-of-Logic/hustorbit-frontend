import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { COLLEGES } from '@hustorbit/data';
import type { Competition, CourseCategory, CourseRecord, Difficulty, Profile } from '@hustorbit/rules';
import { uid } from '@/lib/format';
import { readJson, removeJson, writeJson } from './storage';
import { ApiError, describeError, request, type CourseFeed, type GradeRecord, type ManualCourse } from './api';
import { useBackendSession } from './backend-session';
import { competitionFromAPI, type PublishedCompetition } from './competition-data';
import { useResource, clearResourceCache } from './resources';

export interface ManualCourseInput {
  name: string;
  credits: number;
  category: CourseCategory;
  score: number | null;
  term?: string;
  courseCode?: string;
  courseId?: string;
  retake?: boolean;
  instructor?: string;
  gradeLabel?: string;
  gradedOn?: string;
}

interface LocalData {
  manualCourses: CourseRecord[];
  difficulty: Record<string, Difficulty>;
  /** 在修课程的本人预估分，键是课程 id，值 0..100 */
  expected: Record<string, number>;
}

const EMPTY: LocalData = { manualCourses: [], difficulty: {}, expected: {} };
const dataKey = (accountId: string) => `data:${accountId}`;

function loadLocalData(accountId: string | null): LocalData {
  return accountId ? { ...EMPTY, ...readJson<Partial<LocalData>>(dataKey(accountId), {}) } : EMPTY;
}

function useAppValue() {
  const backend = useBackendSession();
  const { api, updateBinding, logout: endSession } = backend;
  const me = backend.session?.me;
  const account = me?.account ?? null;
  const accountId = account?.id ?? null;
  // 缓存 key 虽然带了账号，切换账号时仍整体清空一次，避免上一个账号的列表借缓存出现在新账号页面。
  // 用 ref 记住上一次的 id，只在真正变化时清，避免每次渲染都清缓存。
  const cachedAccountId = useRef<string | null>(accountId);
  useEffect(() => {
    if (cachedAccountId.current === accountId) return;
    cachedAccountId.current = accountId;
    clearResourceCache();
  }, [accountId]);
  const profileRecord = me?.profile ?? null;
  const recommendationScope = accountId ? `${accountId}:${profileRecord?.version ?? 0}:${Boolean(me?.personalization)}` : null;
  const [local, setLocal] = useState<{ accountId: string | null; data: LocalData }>({ accountId: null, data: EMPTY });
  const localData = useMemo(() => local.accountId === accountId ? local.data : loadLocalData(accountId), [local, accountId]);
  const profile = useMemo<Profile | null>(() => profileRecord ? {
    college: COLLEGES.find(({ name }) => name === profileRecord.college)?.id ?? profileRecord.college,
    grade: profileRecord.grade,
    interests: profileRecord.interests,
  } : null, [profileRecord]);
  const target = profileRecord?.target ?? 85;

  const [term, setTerm] = useState({ accountId: '', id: '' });
  const termId = term.accountId === accountId ? term.id : '';
  const binding = me?.binding;
  const bindingScope = JSON.stringify([accountId, binding?.updatedAt, binding?.keyMasked]);
  const creditScope = JSON.stringify([bindingScope, profileRecord?.college, profileRecord?.major, profileRecord?.enrollmentYear]);
  const feed = useResource<CourseFeed>(api, binding?.status === 'connected'
    ? `/courses${termId ? `?termId=${encodeURIComponent(termId)}` : ''}` : null, creditScope);
  const terms = useResource<{ terms: { id: string; name: string; current: boolean }[] }>(
    api, binding?.status === 'connected' ? '/bingyan/schedule/terms' : null, bindingScope);
  const grades = useResource<{ items: GradeRecord[] }>(api, accountId ? '/grades' : null, accountId);
  const draftCourses = useResource<{ items: ManualCourse[] }>(api, accountId ? '/courses/manual' : null, accountId);
  const preferences = useResource<{ difficulty: Record<string, Difficulty> }>(api, accountId ? '/course-preferences' : null, accountId);
  const [workspaceRevision, setWorkspaceRevision] = useState(0);
  const [planningRevision, setPlanningRevision] = useState(0);
  const [homeRevision, setHomeRevision] = useState(0);
  const [chatRevision, setChatRevision] = useState(0);
  const favorites = useResource<{ items: PublishedCompetition[] }>(api, accountId ? '/favorites' : null, accountId);
  const favoriteItems = useMemo(() => (favorites.data?.items ?? []).map(competitionFromAPI), [favorites.data]);
  const [favoriteFailure, setFavoriteFailure] = useState<{ accountId: string | null; message: string }>();
  const [bindingPending, setBindingPending] = useState(false);
  const bindingLock = useRef(false);
  const favoriteLock = useRef(new Set<string>());

  const updateLocal = useCallback((patch: (current: LocalData) => LocalData) => {
    setLocal((current) => {
      const next = patch(current.accountId === accountId ? current.data : loadLocalData(accountId));
      if (accountId) writeJson(dataKey(accountId), next);
      return { accountId, data: next };
    });
  }, [accountId]);

  async function setBinding(key?: string) {
    if (bindingLock.current) return;
    if (key !== undefined && !key.trim()) throw new ApiError(400, '', '请填写冰岩 Key');
    bindingLock.current = true;
    setBindingPending(true);
    try {
      await updateBinding(key);
      setHomeRevision((revision) => revision + 1);
      setTerm({ accountId: accountId ?? '', id: '' });
      feed.reload();
      terms.reload();
    } finally {
      bindingLock.current = false;
      setBindingPending(false);
    }
  }

  async function saveGrade(input: ManualCourseInput, id?: string) {
    await api<GradeRecord>(id ? `/grades/${encodeURIComponent(id)}` : '/grades', {
      method: id ? 'PUT' : 'POST',
      body: { ...input, term: input.term || currentTerm() },
    });
    setHomeRevision((revision) => revision + 1);
    grades.reload();
    feed.reload();
    if (input.courseId?.startsWith('manual-')) {
      draftCourses.reload();
      updateLocal((data) => ({ ...data, manualCourses: data.manualCourses.filter((course) => course.id !== input.courseId) }));
    }
  }

  async function addManualCourse(input: ManualCourseInput) {
    if (input.score !== null || input.gradeLabel) {
      await saveGrade(input);
      return;
    }
    await api('/courses/manual', {
      method: 'POST', body: { id: `manual-${uid()}`, name: input.name, credits: input.credits,
        category: input.category, term: input.term || currentTerm(), courseCode: input.courseCode ?? '' },
    });
    draftCourses.reload();
    setHomeRevision((revision) => revision + 1);
  }

  async function removeManualCourse(id: string) {
    if (id.startsWith('gr_')) {
      await api<void>(`/grades/${encodeURIComponent(id)}`, { method: 'DELETE' });
      grades.reload();
      feed.reload();
    } else {
      if (draftCourses.data?.items.some((course) => course.id === id)) {
        await api(`/courses/manual/${encodeURIComponent(id)}`, { method: 'DELETE' });
        draftCourses.reload();
      }
      updateLocal((current) => ({ ...current, manualCourses: current.manualCourses.filter((course) => course.id !== id) }));
    }
    setHomeRevision((revision) => revision + 1);
  }

  async function setDifficulty(id: string, difficulty?: Difficulty) {
    await api(`/course-preferences/${encodeURIComponent(id)}`, { method: 'PUT', body: { difficulty: difficulty ?? '' } });
    preferences.reload();
  }

  /** 预估分暂时存在本机（按账号隔离）；后端要持久化时换成接口即可。 */
  function setExpectedScore(id: string, score?: number) {
    updateLocal((current) => {
      const expected = { ...current.expected };
      if (score === undefined || Number.isNaN(score)) delete expected[id];
      else expected[id] = Math.max(0, Math.min(100, Math.round(score)));
      return { ...current, expected };
    });
  }

  const manualItems = draftCourses.data?.items;
  const remoteDifficulty = preferences.data?.difficulty;
  useEffect(() => {
    if (!accountId || !manualItems || !remoteDifficulty ||
      (!localData.manualCourses.some((course) => course.score === null) && !Object.keys(localData.difficulty).length)) return;
    let active = true;
    async function migrate() {
      const written = new Set<string>();
      const syncedDifficulty = new Set<string>();
      try {
        for (const course of localData.manualCourses) {
          if (!active || course.score !== null) continue;
          if (!manualItems?.some(({ id }) => id === course.id)) {
            await api('/courses/manual', { method: 'POST', body: {
              id: course.id, name: course.name, term: course.term || currentTerm(), credits: course.credits,
              category: course.category, courseCode: course.code,
            } });
          }
          written.add(course.id);
        }
        for (const [id, difficulty] of Object.entries(localData.difficulty)) {
          if (!active) break;
          if (!remoteDifficulty?.[id]) await api(`/course-preferences/${encodeURIComponent(id)}`,
            { method: 'PUT', body: { difficulty } });
          syncedDifficulty.add(id);
        }
      } catch { /* Keep any data that has not been saved. */ }
      if (active && (written.size || syncedDifficulty.size)) {
        updateLocal((current) => ({
          ...current,
          manualCourses: current.manualCourses.filter((course) => !written.has(course.id)),
          difficulty: Object.fromEntries(Object.entries(current.difficulty).filter(([id]) => !syncedDifficulty.has(id))),
        }));
        if (written.size) draftCourses.reload();
        if (syncedDifficulty.size) preferences.reload();
      }
    }
    void migrate();
    return () => { active = false; };
  }, [accountId, api, localData, manualItems, remoteDifficulty, updateLocal, draftCourses.reload, preferences.reload]);

  function refreshWorkspace(scope: 'grades' | 'plans' | 'scenarios' | 'conversations' | 'profile-fields' | 'account') {
    if (scope === 'account') {
      if (accountId) removeJson(dataKey(accountId));
      setLocal({ accountId: null, data: EMPTY });
      return;
    }
    if (scope === 'grades') {
      updateLocal((current) => ({ ...current, manualCourses: current.manualCourses.filter((course) => course.score === null) }));
      grades.reload();
      feed.reload();
    }
    if (scope === 'profile-fields' || scope === 'conversations') {
      setWorkspaceRevision((value) => value + 1);
    }
    if (scope === 'plans') favorites.reload();
    if (scope === 'plans' || scope === 'scenarios') setPlanningRevision((value) => value + 1);
    if (scope === 'conversations') setChatRevision((value) => value + 1);
  }

  async function toggleFavorite(id: string) {
    const key = `${accountId}:${id}`;
    if (favorites.loading || favorites.error || favoriteLock.current.has(key)) return false;
    favoriteLock.current.add(key);
    setFavoriteFailure(undefined);
    try {
      await api<void>(`/favorites/competitions/${encodeURIComponent(id)}`, {
        method: favoriteItems.some((item) => item.id === id) ? 'DELETE' : 'POST',
      });
      favorites.reload();
      setHomeRevision((revision) => revision + 1);
      return true;
    } catch (error) {
      setFavoriteFailure({ accountId, message: describeError(error) });
      return false;
    } finally {
      favoriteLock.current.delete(key);
    }
  }

  /** 退出登录先清资源缓存再清会话：退出后旧账号数据不会再被任何页面先读出来。 */
  const logout = useCallback(async () => {
    clearResourceCache();
    await endSession();
  }, [endSession]);

  return {
    account, profileRecord, profile, target, recommendationScope, api, localData, grades, feed, termId, terms,
    roles: me?.roles ?? [], draftCourses, preferences, refreshWorkspace, workspaceRevision, chatRevision, planningRevision,
    binding: feed.data?.binding ?? binding,
    homeRevision, refreshHome: () => setHomeRevision((revision) => revision + 1),
    retryFavorites: () => { setFavoriteFailure(undefined); favorites.reload(); },
    bindingPending, connectBingyan: setBinding,
    setTermId: (id: string) => setTerm({ accountId: accountId ?? '', id }),
    setDifficulty,
    setExpectedScore,
    addManualCourse, removeManualCourse, saveGrade,
    favorites, favoriteItems, toggleFavorite, favoriteError: favoriteFailure?.accountId === accountId ? favoriteFailure?.message : undefined,
    sessionStatus: backend.startup.status,
    sessionError: backend.startup.error,
    restoreSession: backend.restore,
    refreshAccount: backend.refreshAccount,
    authenticate: backend.authenticate,
    logout,
    profileBusy: backend.profileBusy,
    saveProfile: backend.saveProfile,
    syncProfile: backend.syncProfile,
    consent: me?.consent ?? null,
    personalization: me?.personalization ?? false,
    setPersonalization: backend.setPersonalization,
    setAIConsent: backend.setAIConsent,
    confirmCandidate: backend.confirmCandidate,
    revertPreference: backend.revertPreference,
  };
}

const AppContext = createContext<ReturnType<typeof useAppValue> | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const value = useAppValue();
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp 必须在 AppProvider 里使用');
  return value;
}

export function useProfile() {
  const { profile, profileRecord, profileBusy, saveProfile } = useApp();
  return { profile, record: profileRecord, busy: profileBusy, saveProfile };
}

export function useSettings() {
  const { target } = useApp();
  return { target };
}

export function usePlan() {
  const { favoriteItems, favorites, toggleFavorite, favoriteError, retryFavorites } = useApp();
  return {
    items: favoriteItems,
    has: (id: string) => favoriteItems.some((item) => item.id === id),
    toggle: toggleFavorite,
    loading: favorites.loading,
    error: favoriteError ?? favorites.error,
    reload: retryFavorites,
  };
}

const categories: CourseCategory[] = ['必修', '限选', '任选', '实践'];

function courseCategory(value?: string) {
  return categories.find((category) => category === value);
}

/** 冰岩课表把工训、考试也当成排课条目，名字带 [工训]/[考试] 前缀，还夹换行。 */
const SCHEDULE_TAG = /^\s*\[([^\]]+)\]\s*([\s\S]*)$/;

function cleanCourseName(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function courseNameKey(value: string) {
  return value.normalize('NFKC').replace(/\s/g, '').toLowerCase();
}

/** 冰岩只给「第几周、星期几」，考试日期按学期起始日推出来，和它自己的按天课表口径一致。 */
function termDate(startDate: string | undefined, week: number, weekday: number) {
  if (!startDate) return undefined;
  const parts = startDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return undefined;
  const start = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const startWeekday = ((new Date(start).getUTCDay() + 6) % 7) + 1;
  const date = new Date(start + ((week - 1) * 7 + (weekday - startWeekday)) * 86_400_000);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function useBingyan() {
  const app = useApp();
  const { feed, grades, profileRecord, localData, draftCourses, preferences } = app;
  const dismissals = useResource<{ keys: string[] }>(app.api, app.account ? '/course-dismissals' : null, app.account?.id);
  const dismissed = useMemo(() => new Set(dismissals.data?.keys ?? []), [dismissals.data]);
  const syncedCourses = useMemo(() => {
    const data = feed.data;
    if (!data) return [];
    const toCourse = (item: CourseFeed['schedule'][number], status: CourseRecord['status']): CourseRecord => {
      const term = item.term || data.term?.id;
      const match = item.type === 'me' ? '限选' : item.type === 'pe' ? '任选' : courseCategory(item.type);
      return {
        id: `${item.id}:${term ?? ''}:${status}`, syncedId: item.id, name: cleanCourseName(item.name), code: '',
        credits: item.credits.status === 'confirmed' ? item.credits.value ?? 0 : 0,
        creditStatus: item.credits.status, creditSource: item.credits.source,
        creditCandidate: item.credits.status === 'candidate' && item.credits.source === 'catalog' ? item.credits.value ?? undefined : undefined,
        category: match ?? '任选', categoryKnown: Boolean(match), categorySource: match ? 'bingyan' : undefined, term, semester: termSemester(term, profileRecord?.enrollmentYear),
        status, score: null, instructor: item.teacher, source: 'bingyan',
      };
    };
    // 冰岩课表里的 [工训] 并成一条，[考试] 并进同名课程，剩下的才是课程本身。
    const regular: CourseFeed['schedule'] = [];
    const training: CourseFeed['schedule'] = [];
    const examDates = new Map<string, string>();
    for (const item of data.schedule) {
      if (item.custom) continue;
      const tagged = SCHEDULE_TAG.exec(item.name);
      const tag = tagged?.[1].trim();
      if (tag === '工训') training.push(item);
      else if (tag === '考试') {
        // 上游只给周次和星期几，考试日期按学期起始日换算。
        const lesson = item.lessons?.[0];
        const at = lesson?.weeks?.length ? termDate(data.term?.startDate, lesson.weeks[0], lesson.weekday) : undefined;
        if (at && tagged) examDates.set(courseNameKey(cleanCourseName(tagged[2])), at);
      } else regular.push(item);
    }
    const scheduled = regular.map((item) => {
      const course = toCourse(item, 'in_progress');
      const examAt = examDates.get(courseNameKey(course.name));
      return examAt ? { ...course, examAt } : course;
    });
    const trainingCourse: CourseRecord[] = training.length ? [{
      id: `by-training:${data.term?.id ?? ''}:in_progress`, name: '工程实践训练', code: '',
      credits: 0, creditStatus: 'missing', category: '实践', categoryKnown: true, categorySource: 'bingyan',
      term: training[0].term || data.term?.id, semester: termSemester(training[0].term || data.term?.id, profileRecord?.enrollmentYear),
      status: 'in_progress', score: null, source: 'bingyan',
    }] : [];
    return [...scheduled, ...trainingCourse, ...data.completed.map((course) => toCourse(course, 'completed'))];
  }, [feed.data, profileRecord?.enrollmentYear]);
  const courses = useMemo(() => {
    const confirmed = (grades.data?.items ?? []).map((grade): CourseRecord => ({
      id: grade.id, gradeId: grade.id, syncedId: grade.courseId, code: grade.courseCode ?? '',
      name: grade.name, credits: grade.credits, category: grade.category ?? '任选', categoryKnown: Boolean(grade.category), categorySource: grade.category ? 'user' : undefined,
      instructor: grade.instructor, gradeLabel: grade.gradeLabel, gradedOn: grade.gradedOn,
      term: grade.term, semester: termSemester(grade.term, profileRecord?.enrollmentYear),
      status: 'completed', score: grade.score, retake: grade.retake, source: 'manual',
    }));
    const synced = syncedCourses.filter((course) => !confirmed.some((grade) =>
      grade.syncedId === course.syncedId && grade.term === course.term));
    const drafts = (draftCourses.data?.items ?? []).map((course): CourseRecord => ({
      ...course, code: course.courseCode, categorySource: 'user', source: 'manual', score: null, status: 'in_progress',
      // 手动录入时用户自己选了类别，类别是确定的，别让未匹配培养方案的课被当成「类别未知」排除。
      categoryKnown: Boolean(course.category),
      semester: termSemester(course.term, profileRecord?.enrollmentYear),
    }));
    const old = localData.manualCourses.filter((course) => !drafts.some(({ id }) => id === course.id));
    return [...synced, ...confirmed, ...drafts, ...old]
      .filter((course) => !dismissed.has(course.id))
      .map((course) => ({
        ...course,
        difficulty: preferences.data?.difficulty[course.id] ?? localData.difficulty[course.id] ?? course.difficulty,
        expectedScore: localData.expected[course.id] ?? course.expectedScore,
      }));
  }, [grades.data, syncedCourses, localData, draftCourses.data, preferences.data, profileRecord?.enrollmentYear, dismissed]);
  return {
    status: app.binding?.status ?? 'disconnected', keyMasked: app.binding?.keyMasked, updatedAt: app.binding?.updatedAt,
    bingyanCourses: syncedCourses, manualCourses: courses.filter((course) => course.source === 'manual'), courses,
    connect: (key: string) => app.connectBingyan(key), disconnect: () => app.connectBingyan(),
    bindingPending: app.bindingPending, addManualCourse: app.addManualCourse, saveGrade: app.saveGrade,
    removeManualCourse: app.removeManualCourse, setDifficulty: app.setDifficulty, setExpectedScore: app.setExpectedScore,
    expectedScores: localData.expected,
    async dismissCourse(courseId: string) {
      await app.api('/course-dismissals', { method: 'POST', body: { key: courseId } });
      dismissals.reload();
    },
    async confirmCatalogCredits(courseId: string, value: number) {
      await app.api(`/courses/${encodeURIComponent(courseId)}/credits/confirm`, {
        method: 'POST', body: { source: 'catalog', value },
      });
      feed.reload();
      app.refreshHome();
    },
    feed, grades, draftCourses, terms: app.terms, termId: app.termId, setTermId: app.setTermId,
  };
}

function termSemester(term: string | undefined, enrollmentYear: number | undefined) {
  if (!term || !enrollmentYear || !/^\d{4}[12]$/.test(term)) return 0;
  return Math.max(0, (Number(term.slice(0, 4)) - enrollmentYear) * 2 + Number(term[4]));
}

function shanghaiDate() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
}

export function currentTerm() {
  const [year, month] = shanghaiDate().split('-').map(Number);
  return month >= 9 ? `${year}1` : month <= 1 ? `${year - 1}1` : `${year - 1}2`;
}

/** 当前学期序号（1..maxSemester）：按入学年份和当前学期推算，用于按培养方案推断已修课程。 */
export function semesterOfEnrollment(enrollmentYear?: number) {
  if (!enrollmentYear) return 1;
  const term = currentTerm();
  return Math.max(1, 2 * (Number(term.slice(0, 4)) - enrollmentYear) + Number(term[4]));
}

const DataContext = createContext<{
  today: string; competitions: Competition[]; crawledAt: string; loading: boolean; error?: string; reload: () => void;
} | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const list = useResource<PublishedCompetition[]>(request, '/content/competitions');
  const today = shanghaiDate();
  const competitions = useMemo(() => (list.data ?? []).map(competitionFromAPI), [list.data]);
  const crawledAt = competitions.reduce((date, item) => item.crawledAt > date ? item.crawledAt : date, '');
  return <DataContext.Provider value={{ ...list, today, competitions, crawledAt }}>{children}</DataContext.Provider>;
}

export function useData() {
  const value = useContext(DataContext);
  if (!value) throw new Error('useData 必须在 DataProvider 里使用');
  return value;
}
