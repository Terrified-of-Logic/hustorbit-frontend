import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { AdmissionPolicy, CourseCategory, CourseRecord, Curriculum } from '@hustorbit/rules';
import { useApp } from './store';
import { useResource } from './resources';

interface CurriculumChoice {
  id: string;
  college: string;
  major: string;
  direction?: string;
  durationYears?: number;
  version: string;
  selected: boolean;
}

interface ElectiveGroup {
  id: string;
  name: string;
  minCredits: number;
  minCourses?: number;
  options: string[];
  optionKeys?: string[];
  subgroups?: ElectiveGroup[];
  scope?: string;
  constraints?: { type: string; category?: string; minCredits?: number; minCourses?: number; note?: string }[];
  note?: string;
  conditions?: ElectiveGroup[];
}

export interface CurriculumDetails extends CurriculumChoice {
  sourceUrl: string;
  verifiedAt: string;
  effectiveFrom: number;
  modules: {
    id: string; name: string; requiredCredits: number; requirementType?: 'required' | 'elective';
    courses: { code: string; name: string; credits: number; semester: number; semesterEnd?: number; semesterList?: number[]; crossListed?: boolean; nature?: string }[];
  }[];
  practice?: { name: string; code?: string; courseKey?: string; credits: number }[];
  extracurricular?: { requiredCredits: number; electiveMinCredits: number; requiredCourses?: { name: string; credits: number }[] };
  creditRequirements?: { totalMinCredits?: number; inClassMinCredits?: number };

  electiveGroups: ElectiveGroup[];
  substitutions: { from: string; to: string; condition: string }[];
  additionalRequirements?: string[];
}

export interface PolicyClause {
  section?: string;
  sourceUrl?: string;
  summary?: string;
  page?: number;
}

interface RewardRule {
  code: string;
  name: string;
  summary: string;
}

export interface PolicyRecord {
  id: string;
  college?: string;
  cohort?: number;
  status: string;
  includedCategories: CourseCategory[];
  includedModuleIds?: string[];
  firstAcademicYears?: number;
  retake?: string;
  precision?: number;
  termCutoff?: string;
  gradeScale?: string;
  gradeScaleValues?: Record<string, number>;
  verifiedAt?: string;
  notes?: string[];
  clauses: PolicyClause[];
  rewardSource?: PolicyClause;
  rewardNotes?: string[];
  rewardRules?: RewardRule[];
}

const categories: CourseCategory[] = ['必修', '限选', '任选', '实践'];
export const GENERAL_POLICY: AdmissionPolicy = {
  college: '', collegeName: '通用估算', year: 0, sourceUrl: '', crawledAt: '',
  weighted: { description: '百分制成绩按学分加权', includedCategories: categories, note: '适用学院口径待核实时使用通用估算。' },
};

export function moduleCategory(module: CurriculumDetails['modules'][number]): CourseCategory {
  if (module.id.includes('practice') || module.name.includes('实践')) return '实践';
  if (module.requirementType === 'required' || (!module.requirementType && module.name.includes('必修'))) return '必修';
  return module.name.includes('专业') || module.courses.some((course) => course.nature === '限选') ? '限选' : '任选';
}

interface Membership { courseId: string; moduleId: string }

function useAcademicCatalogValue() {
  const { api, account, profileRecord, profile } = useApp();
  const scope = account?.id;
  const curriculumScope = JSON.stringify([scope, profileRecord?.college, profileRecord?.major, profileRecord?.enrollmentYear]);
  const choices = useResource<{ items: CurriculumChoice[] }>(api, profileRecord
    ? `/curricula?${new URLSearchParams({
      college: profileRecord.college, major: profileRecord.major, enrollmentYear: String(profileRecord.enrollmentYear),
    })}` : null, curriculumScope);
  const items = choices.data?.items ?? [];
  // 没显式选过班型时默认用第一套方案，不逼用户先选。
  const selected = items.find((item) => item.selected) ?? items[0];
  const details = useResource<CurriculumDetails>(api, selected ? `/curricula/${encodeURIComponent(selected.id)}` : null, scope);
  const policyScope = JSON.stringify([scope, profileRecord?.college, profileRecord?.targetCohort]);
  const policies = useResource<{ items: PolicyRecord[] }>(api, profileRecord
    ? `/academic/policies?${new URLSearchParams({ college: profileRecord.college, cohort: String(profileRecord.targetCohort) })}` : null, policyScope);
  const general = useResource<PolicyRecord>(api, scope ? '/academic/policies/general' : null, scope);
  const memberships = useResource<{ items: Membership[] }>(api, selected ? `/curricula/${encodeURIComponent(selected.id)}/memberships` : null, scope);
  const published = policies.data?.items.find((item) => item.status === 'published');
  const activePolicy = published ?? general.data;
  const precision = Math.max(0, Math.min(10, activePolicy?.precision ?? 2));
  const policy = useMemo<AdmissionPolicy>(() => published ? {
    ...GENERAL_POLICY, college: profile?.college ?? '', collegeName: published.college ?? '学院口径',
    year: published.cohort ?? 0, sourceUrl: published.clauses.find((clause) => clause.sourceUrl)?.sourceUrl ?? '',
    crawledAt: published.verifiedAt ?? '',
    weighted: { ...GENERAL_POLICY.weighted,
      includedCategories: published.includedCategories.length ? published.includedCategories : categories,
      note: [...(published.notes ?? []), published.retake].filter(Boolean).join(' ') },
  } : general.data ? {
    ...GENERAL_POLICY, weighted: { ...GENERAL_POLICY.weighted, includedCategories: general.data.includedCategories,
      note: general.data.notes?.join(' ') ?? GENERAL_POLICY.weighted.note },
  } : GENERAL_POLICY, [published, general.data, profile?.college]);
  const curriculum = useMemo<Curriculum>(() => {
    const data = details.data;
    const requirements = new Map<CourseCategory, number>();
    const courses = new Map<string, Curriculum['courses'][number]>();
    for (const module of data?.modules ?? []) {
      const category = moduleCategory(module);
      requirements.set(category, (requirements.get(category) ?? 0) + module.requiredCredits);
      for (const course of module.courses) {
        if (course.crossListed) continue;
        const previous = courses.get(course.code);
        if (!previous || (previous.category !== '必修' && category === '必修')) courses.set(course.code, { ...course, category, moduleId: module.id });
      }
    }
    return {
      college: profile?.college ?? '', collegeName: profileRecord?.college ?? '', major: profileRecord?.major ?? '',
      version: data?.version ?? '', crawledAt: data?.verifiedAt ?? '', sourceUrl: data?.sourceUrl ?? '',
      categories: [...requirements].map(([name, requiredCredits]) => ({ name, requiredCredits })),
      courses: [...courses.values()],
      extracurricularCourses: data?.extracurricular?.requiredCourses,
    };
  }, [details.data, profile?.college, profileRecord?.college, profileRecord?.major]);
  async function select(id: string) {
    await api('/curricula/select', { method: 'POST', body: { curriculumId: id } });
    choices.reload();
  }
  const assigned = useMemo(() => new Map((memberships.data?.items ?? []).map((item) => [item.courseId, item.moduleId])), [memberships.data]);
  const modules = useMemo(() => new Map((details.data?.modules ?? []).map((module) => [module.id, moduleCategory(module)])), [details.data]);
  async function assign(courseId: string, moduleId: string) {
    if (!selected) return;
    await api(`/curricula/${encodeURIComponent(selected.id)}/memberships`, { method: 'POST', body: { courseId, moduleId } });
    memberships.reload();
  }
  return { choices, items, selected, details, curriculum, policies, general, published, policy, precision, select, memberships, assigned, modules, assign };
}

const AcademicContext = createContext<ReturnType<typeof useAcademicCatalogValue> | null>(null);

export function AcademicCatalogProvider({ children }: { children: ReactNode }) {
  const catalog = useAcademicCatalogValue();
  return <AcademicContext.Provider value={catalog}>{children}</AcademicContext.Provider>;
}

export function useAcademicCatalog() {
  const catalog = useContext(AcademicContext);
  if (!catalog) throw new Error('useAcademicCatalog 必须在 AcademicCatalogProvider 里使用');
  return catalog;
}

export function courseMembershipID(record: CourseRecord) {
  return record.gradeId ?? record.syncedId ?? record.id;
}

export function scenarioCourseID(record: CourseRecord) {
  return record.syncedId ? `${record.syncedId}:${record.term ?? ''}` : record.id;
}

export function findCurriculumCourse(curriculum: Curriculum, name: string, code?: string) {
  if (code) {
    const exact = curriculum.courses.find((course) => course.code === code);
    if (exact) return exact;
  }
  const key = normalizedName(name);
  const matches = curriculum.courses.filter((course) => normalizedName(course.name) === key);
  if (matches.length === 1) return matches[0];
  // 冰岩课表名常带（B）（上）（一）这类班型或学期后缀，去掉括号再比一次。
  const looseKey = withoutBrackets(key);
  const loose = curriculum.courses.filter((course) => withoutBrackets(normalizedName(course.name)) === looseKey);
  if (loose.length === 1) return loose[0];
  // 再退一步：一方完整包含另一方（如「微积分（B）」对「微积分」），只在唯一时采用。
  const contained = curriculum.courses
    .filter((course) => {
      const other = normalizedName(course.name);
      return key.length >= 3 && other.length >= 3 && (key.includes(other) || other.includes(key));
    })
    .sort((a, b) => normalizedName(b.name).length - normalizedName(a.name).length);
  return contained.length === 1 ? contained[0] : undefined;
}

function withoutBrackets(value: string) {
  return value.replace(/[（(][^）)]*[）)]/g, '');
}

/** 华科公共体育选项课的项目名（选项课 A/B 类 + 保健课），用于把各种体育项目归到「大学体育」。 */
const PE_PROJECTS = [
  '足球', '篮球', '排球', '气排球', '网球', '羽毛球', '乒乓球',
  '户外运动', '健美', '体育舞蹈', '瑜伽', '大众健美操', '健美操', '形体',
  '大众艺术体操', '艺术体操', '体操', '啦啦操', '武术', '太极柔力球', '太极拳',
  '跆拳道', '散打', '合球', '毽球', '手球', '女子防身术', '龙舟运动', '龙舟', '舞龙', '双健',
  '田径', '游泳', '定向越野', '橄榄球', '射箭', '皮划艇', '匹克球', '攀岩', '轮滑',
  '跳绳', '健身气功', '街舞', '飞盘', '体育保健', '体质健康促进',
];

/** 去掉班型、水平和分类后缀：网球（一）/ 网球<二> / 网球一 / 足球 A类 → 项目名。 */
const PE_SUFFIX = /(?:[（(<][^）)>]*[）)>]|[一二三四]|水平[一二三四]|A类|B类|\d+)+$/i;

function isSportsCourse(name: string) {
  const normalized = normalizedName(name);
  if (/^大学体育/.test(normalized)) return true;
  const core = normalized.replace(PE_SUFFIX, '');
  return PE_PROJECTS.some((project) => core === project || core.startsWith(project));
}

function matchTimetableCourse(record: CourseRecord, curriculum: Curriculum) {
  if (record.semester < 1) return;
  const name = normalizedName(record.name);
  // 冰岩课表的 [工训] 并成一条，按培养方案里的「工程训练（七）」算；各种体育项目都归「大学体育」。
  const training = name === '工训' || name === '工程实践训练' || name === '工程训练';
  const sports = isSportsCourse(record.name);
  if (!training && !sports) return;
  const title = training ? /^工程训练\(/ : /^大学体育\(/;
  const matching = curriculum.courses.filter((course) =>
    title.test(normalizedName(course.name)) &&
    (course.semesterList?.length ? course.semesterList.includes(record.semester)
      : course.semester > 0 && record.semester >= course.semester && record.semester <= (course.semesterEnd ?? course.semester)));
  return matching.length === 1 ? matching[0] : undefined;
}

/** 课程实际覆盖的学期：优先用学期列表，其次用起止学期。 */
function courseSemesters(course: Curriculum['courses'][number]): number[] {
  if (course.semesterList?.length) return course.semesterList;
  const start = course.semester;
  if (start < 1) return [];
  const end = Math.max(start, course.semesterEnd ?? start);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

/**
 * 没有课表/成绩数据时按培养方案推荐学期推断：
 * 早于当前学期的课程算已修，当前学期（含跨到当前学期的课）算在修。
 * 只用于学分进度，不参与加权（没有分数）。
 */
export function inferredCurriculumCourses(curriculum: Curriculum, semester: number): CourseRecord[] {
  const current = Math.max(1, Math.trunc(semester));
  const inferred: CourseRecord[] = [];
  for (const course of curriculum.courses) {
    const semesters = courseSemesters(course);
    if (!semesters.length) continue;
    const first = Math.min(...semesters);
    const inProgress = semesters.includes(current);
    const completed = first < current && !inProgress;
    if (!inProgress && !completed) continue;
    inferred.push({
      id: `cur-assumed:${course.code || course.name}`,
      code: course.code,
      name: course.name,
      credits: course.credits,
      category: course.category,
      categoryKnown: true,
      categorySource: 'curriculum',
      moduleId: course.moduleId,
      semester: first,
      status: inProgress ? 'in_progress' : 'completed',
      score: null,
      assumed: true,
      creditStatus: 'confirmed',
      creditSource: 'curriculum',
      source: 'manual',
    });
  }
  return inferred;
}

export function matchCurriculum(
  courses: CourseRecord[], curriculum: Curriculum, assigned?: Map<string, string>, modules?: Map<string, CourseCategory>,
  semester?: number,
): CourseRecord[] {
  const records: CourseRecord[] = courses.map((record): CourseRecord => {
    const matched = findCurriculumCourse(curriculum, record.name, record.code) ?? matchTimetableCourse(record, curriculum);
    const extracurricular = matched ? undefined : curriculum.extracurricularCourses?.find((course) =>
      course.credits > 0 && normalizedName(course.name) === normalizedName(record.name));
    if (extracurricular) {
      return { ...record, extracurricular: true, credits: extracurricular.credits, category: '必修',
        categoryKnown: true, categorySource: 'curriculum', creditSource: 'curriculum', creditStatus: 'confirmed' };
    }
    const confirmation = assigned?.get(courseMembershipID(record));
    const moduleCategory = confirmation ? modules?.get(confirmation) : undefined;
    const useCredits = Boolean(matched && matched.credits > 0);
    const keepCategory = record.categorySource === 'user' && !moduleCategory;
    return {
      ...record,
      code: matched ? matched.code : record.code,
      category: moduleCategory ?? (keepCategory ? record.category : matched ? matched.category : record.category),
      categoryKnown: Boolean(moduleCategory || matched) || record.categoryKnown,
      categorySource: moduleCategory ? 'user' : matched && !keepCategory ? 'curriculum' : record.categorySource,
      moduleId: confirmation ?? (matched ? matched.moduleId : undefined),
      credits: useCredits && matched ? matched.credits : record.credits,
      creditSource: useCredits ? 'curriculum' : record.creditSource,
      creditStatus: useCredits ? 'confirmed' : record.creditStatus,
    };
  });
  if (!semester) return records;
  // 冰岩已经同步出在修课程时，在修以同步结果为准，不再按培养方案推断；
  // 推断只补早学期的已修课程。
  const syncedInProgress = courses.some((course) => course.status === 'in_progress' && course.source === 'bingyan');
  // 早学期课按已修、当前学期课按在修补上，已有同名/同代码记录的不重复加。
  const knownCodes = new Set(records.map((course) => course.code).filter(Boolean));
  const knownNames = new Set(records.map((course) => normalizedName(course.name)));
  for (const course of inferredCurriculumCourses(curriculum, semester)) {
    if (syncedInProgress && course.status === 'in_progress') continue;
    if ((course.code && knownCodes.has(course.code)) || knownNames.has(normalizedName(course.name))) continue;
    records.push(course);
  }
  return records;
}

function normalizedName(value: string) {
  return value.normalize('NFKC').replace(/\s/g, '').toLowerCase();
}

export function curriculumRecords(courses: CourseRecord[], curriculum: Curriculum) {
  const known = new Map(curriculum.courses.map((course) => [course.code, course]));
  const picked = new Map<string, CourseRecord>();
  const rank = (course: CourseRecord) => course.score !== null && course.score >= 60 ? 3 : course.status === 'in_progress' ? 2 : 1;
  for (const record of courses) {
    const required = known.get(record.code);
    if ((!required && !record.moduleId) || (record.status === 'completed' && record.score === null && !record.assumed)) continue;
    const identity = record.code || record.syncedId || record.id;
    const previous = picked.get(identity);
    if (!previous || rank(record) > rank(previous)) {
      picked.set(identity, { ...record, credits: record.credits || required?.credits || 0,
        category: required && record.moduleId === required.moduleId ? required.category : record.category });
    }
  }
  return [...picked.values()];
}

export function policyRecords(courses: CourseRecord[], policy: PolicyRecord | undefined, enrollmentYear: number | undefined) {
  if (!policy) return courses;
  const moduleIds = new Set(policy.includedModuleIds);
  // 素质教育基础必修（思政、英语、语文、体育）按统一口径计入加权，不受细则模块范围影响。
  const GENERAL_REQUIRED = 'general-required';
  const eligible = courses.filter((course) => {
    if (moduleIds.size) {
      if (course.moduleId) {
        if (!moduleIds.has(course.moduleId) && course.moduleId !== GENERAL_REQUIRED) return false;
      } else if (course.category !== '必修') {
        // 培养方案没收录的课没有模块可查：公共必修（如军事理论）按必修计入，选修和未知类别不计。
        return false;
      }
    }
    const validTerm = course.term && /^\d{4}[12]$/.test(course.term);
    const year = validTerm ? Number(course.term?.slice(0, 4)) : 0;
    if (policy.firstAcademicYears && enrollmentYear && (year < enrollmentYear || year >= enrollmentYear + policy.firstAcademicYears)) return false;
    if (!policy.termCutoff) return true;
    const end = course.term?.endsWith('1') ? `${year + 1}-01-31` : `${year + 1}-08-31`;
    const date = course.gradedOn || (validTerm ? end : '');
    return Boolean(date && date <= policy.termCutoff);
  }).map((course) => course.gradeLabel && policy.gradeScaleValues?.[course.gradeLabel] !== undefined
    ? { ...course, score: policy.gradeScaleValues[course.gradeLabel] } : course);
  const first = Boolean(policy.retake?.includes('首次') || policy.retake?.includes('第一次'));
  const highest = Boolean(policy.retake?.includes('最高'));
  if (!first && !highest) return eligible;

  const attempts = new Map<string, CourseRecord>();
  for (const course of eligible) {
    if (course.score === null || (first && course.retake)) continue;
    const code = course.code || course.syncedId || `${normalizedName(course.name)}:${course.instructor ?? ''}`;
    const previous = attempts.get(code);
    if (!previous || (first && (course.term ?? '') < (previous.term ?? '')) || (highest && course.score > (previous.score ?? 0))) {
      attempts.set(code, course);
    }
  }
  return [...eligible.filter((course) => course.score === null), ...attempts.values()];
}
