import { countedCourses } from './courses';
import type { AdmissionPolicy, CourseCategory, CourseRecord, Curriculum, CurriculumCourse, Grade } from './types';

export interface WeightedResult {
  /** 没有任何计入课程时为 null */
  weighted: number | null;
  countedCredits: number;
  countedCourses: number;
}

export interface RequiredAverage {
  average: number | null;
  inProgressCourses: number;
  inProgressCredits: number;
  feasible: boolean;
}

export interface CategoryProgress {
  category: CourseCategory;
  required: number;
  earned: number;
  inProgress: number;
  remaining: number;
  /** 0..100 */
  percent: number;
}

export interface CurriculumProgress {
  categories: CategoryProgress[];
  required: number;
  earned: number;
  inProgress: number;
  remaining: number;
  percent: number;
  /** 已出分但不到 60 分的课程 */
  failed: CourseRecord[];
}

interface Scored {
  score: number;
  credits: number;
}

function average(items: Scored[]): { weighted: number | null; credits: number } {
  const credits = items.reduce((sum, item) => sum + item.credits, 0);
  if (credits === 0) return { weighted: null, credits: 0 };
  const total = items.reduce((sum, item) => sum + item.score * item.credits, 0);
  return { weighted: total / credits, credits };
}

function scored(course: CourseRecord): Scored | null {
  return course.score === null ? null : { score: course.score, credits: course.credits };
}

/** 加权 = Σ(成绩 × 学分) / Σ学分，只计细则里列入的类别和已出分的课程。 */
export function weightedScore(courses: CourseRecord[], policy: AdmissionPolicy): WeightedResult {
  const items = countedCourses(courses, policy)
    .filter((course) => course.status === 'completed')
    .map(scored)
    .filter((item): item is Scored => item !== null);
  const result = average(items);
  return { weighted: result.weighted, countedCredits: result.credits, countedCourses: items.length };
}

/** 推演：用在修课程的预期分、已修课程的重考分替换后重算。expected 的键是课程 id。 */
export function whatIf(
  courses: CourseRecord[],
  expected: Record<string, number>,
  policy: AdmissionPolicy,
): WeightedResult {
  const items = countedCourses(courses, policy)
    .flatMap((course): Scored[] => {
      if (course.status === 'completed') {
        const value = expected[course.id];
        if (value !== undefined) return [{ score: value, credits: course.credits }];
        const done = scored(course);
        return done ? [done] : [];
      }
      const value = expected[course.id];
      return value === undefined ? [] : [{ score: value, credits: course.credits }];
    });
  const result = average(items);
  return { weighted: result.weighted, countedCredits: result.credits, countedCourses: items.length };
}

/** 要达到目标加权，本学期在修课程平均要考多少分。 */
export function requiredAverage(courses: CourseRecord[], target: number, policy: AdmissionPolicy): RequiredAverage {
  const counted = countedCourses(courses, policy);
  const done = counted.filter((course) => course.status === 'completed').map(scored).filter((item): item is Scored => item !== null);
  const pending = counted.filter((course) => course.status === 'in_progress');
  const doneCredits = done.reduce((sum, item) => sum + item.credits, 0);
  const doneTotal = done.reduce((sum, item) => sum + item.score * item.credits, 0);
  const pendingCredits = pending.reduce((sum, course) => sum + course.credits, 0);
  if (pendingCredits === 0) {
    return { average: null, inProgressCourses: 0, inProgressCredits: 0, feasible: false };
  }
  const averageScore = (target * (doneCredits + pendingCredits) - doneTotal) / pendingCredits;
  return {
    average: averageScore,
    inProgressCourses: pending.length,
    inProgressCredits: pendingCredits,
    feasible: averageScore <= 100,
  };
}

/** 培养方案完成进度。已出分且不低于 60 分才计获得学分；按学期推断的已修只计学分。 */
const round2 = (value: number) => Math.round(value * 100) / 100;

export function curriculumProgress(curriculum: Curriculum, courses: CourseRecord[]): CurriculumProgress {
  const byCategory = new Map<CourseCategory, { earned: number; inProgress: number }>();
  const failed: CourseRecord[] = [];
  for (const course of courses) {
    const entry = byCategory.get(course.category) ?? { earned: 0, inProgress: 0 };
    if (course.status === 'in_progress') entry.inProgress += course.credits;
    else if (course.assumed) entry.earned += course.credits;
    else if (course.score !== null && course.score >= 60) entry.earned += course.credits;
    else failed.push(course);
    byCategory.set(course.category, entry);
  }

  const categories = curriculum.categories.map((category): CategoryProgress => {
    const entry = byCategory.get(category.name) ?? { earned: 0, inProgress: 0 };
    // 多修的学分不计入进度上限，否则会出现「已修超过应修」。
    const earned = category.requiredCredits > 0 ? round2(Math.min(entry.earned, category.requiredCredits)) : 0;
    return {
      category: category.name,
      required: round2(category.requiredCredits),
      earned,
      inProgress: round2(entry.inProgress),
      remaining: round2(Math.max(0, category.requiredCredits - earned)),
      percent:
        category.requiredCredits > 0 ? Math.min(100, Math.round((100 * earned) / category.requiredCredits)) : 0,
    };
  });

  const required = round2(categories.reduce((sum, item) => sum + item.required, 0));
  const earned = round2(categories.reduce((sum, item) => sum + item.earned, 0));
  const inProgress = round2(categories.reduce((sum, item) => sum + item.inProgress, 0));
  return {
    categories,
    required,
    earned,
    inProgress,
    remaining: Math.max(0, required - earned),
    percent: required > 0 ? Math.min(100, Math.round((100 * earned) / required)) : 0,
    failed,
  };
}

/** 秋季学期：大一第 1 学期，大二第 3 学期，以此类推。 */
export function currentSemester(grade: Grade): number {
  return (['大一', '大二', '大三', '大四'].indexOf(grade) * 2) + 1;
}

/** 培养方案里本学期建议修、且还没修的课。 */
export function suggestedCourses(curriculum: Curriculum, grade: Grade, courses: CourseRecord[]): CurriculumCourse[] {
  const semester = currentSemester(grade);
  const taken = new Set(courses.map((course) => course.code));
  return curriculum.courses.filter((course) => course.semester === semester && !taken.has(course.code));
}

/** 一条竞赛的加分记录：名称 + 对应加分，没换算成综合成绩前只累加这里。 */
export interface BonusItem {
  name: string;
  bonus?: number | null;
}

/** 竞赛加分合计；未填写或负数按 0 计。 */
export function bonusTotal(items: BonusItem[]): number {
  return items.reduce((sum, item) => sum + Math.max(0, item.bonus ?? 0), 0);
}

export interface CompositeScore {
  /** 加权按比例折算后的部分（默认 0.9） */
  weightedPart: number;
  /** 计入的竞赛加分（已按上限封顶） */
  bonus: number;
  /** 原始加分合计 */
  bonusRaw: number;
  /** 加权 × 0.9 + 加分 */
  total: number;
}

/** 推免综合成绩参考：加权按 0.9 折算，竞赛加分默认最多计 10 分。加权缺失时返回 null。 */
export function compositeScore(
  weighted: number | null,
  bonus: number,
  options: { weight?: number; cap?: number } = {},
): CompositeScore | null {
  if (weighted === null || !Number.isFinite(weighted)) return null;
  const weight = options.weight ?? 0.9;
  const cap = options.cap ?? 10;
  const bonusRaw = Math.max(0, Number.isFinite(bonus) ? bonus : 0);
  const counted = Math.min(bonusRaw, cap);
  return { weightedPart: weighted * weight, bonus: counted, bonusRaw, total: weighted * weight + counted };
}
