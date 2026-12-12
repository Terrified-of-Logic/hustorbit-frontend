import type { AdmissionPolicy, CourseRecord } from './types';

export type RiskLevel = '高' | '中' | '低';

export interface ReviewItem {
  course: CourseRecord;
  /** 学分占本学期在修课程的比例 0..1 */
  weight: number;
  /** 提分空间 */
  room: number;
  /** 保守估计分 */
  estimate: number;
  risk: RiskLevel;
  /** 0..100 */
  priority: number;
  suggestedDays: number;
  reason: string;
}

export interface ReviewOptions {
  /** 单门课的目标分 */
  target?: number;
  /** 期末周总天数 */
  totalDays?: number;
}

/** 在修课程没有成绩、也没有单独预估时的默认估计分，和前端滑块的默认位置一致。 */
export const DEFAULT_EXPECTED = 85;

/** @deprecated 用 DEFAULT_EXPECTED；保留旧名字。 */
export const CONSERVATIVE_ESTIMATE = DEFAULT_EXPECTED;

export function countedCourses(courses: CourseRecord[], policy: AdmissionPolicy): CourseRecord[] {
  return courses.filter((course) => !course.extracurricular && course.credits > 0 &&
    (course.categoryKnown === false ? policy.weighted.includedCategories.length === 4 : policy.weighted.includedCategories.includes(course.category)));
}

/** 每门课提高 10 分对总加权的拉动。 */
export function courseLeverage(courses: CourseRecord[], policy: AdmissionPolicy): Record<string, number> {
  const counted = countedCourses(courses, policy);
  const total = counted.reduce((sum, course) => sum + course.credits, 0);
  const leverage: Record<string, number> = {};
  for (const course of courses) {
    leverage[course.id] = total > 0 && counted.includes(course) ? (10 * course.credits) / total : 0;
  }
  return leverage;
}

export function estimateScore(course: CourseRecord): number {
  if (course.score !== null) return course.score;
  return course.expectedScore ?? DEFAULT_EXPECTED;
}

/** 挂科风险按已有成绩或保守估计推算，不是学校数据。 */
export function riskOf(course: CourseRecord): RiskLevel {
  const estimate = estimateScore(course);
  if (estimate < 70) return '高';
  return estimate < 80 ? '中' : '低';
}

const RISK_FACTOR = { 高: 1.5, 中: 1, 低: 0.6 } as const;

/** 复习优先级 = 学分权重 × 提分空间 × 挂科风险。 */
export function reviewPriority(
  courses: CourseRecord[],
  policy: AdmissionPolicy,
  options: ReviewOptions = {},
): ReviewItem[] {
  const target = options.target ?? 85;
  const totalDays = options.totalDays ?? 14;
  const list = countedCourses(courses, policy).filter((course) => course.status === 'in_progress');
  const totalCredits = list.reduce((sum, course) => sum + course.credits, 0);
  if (list.length === 0 || totalCredits === 0) return [];

  const raw = list.map((course) => {
    const weight = course.credits / totalCredits;
    const estimate = estimateScore(course);
    const room = Math.max(0, target - estimate);
    const risk = riskOf(course);
    return { course, weight, estimate, room, risk, value: weight * room * RISK_FACTOR[risk] };
  });
  const total = raw.reduce((sum, item) => sum + item.value, 0);

  return raw
    .map((item) => ({
      course: item.course,
      weight: item.weight,
      room: item.room,
      estimate: item.estimate,
      risk: item.risk,
      priority: total > 0 ? Math.round((100 * item.value) / total) : Math.round(100 / raw.length),
      suggestedDays: total > 0 ? Math.max(1, Math.round((totalDays * item.value) / total)) : 1,
      reason: `${item.course.credits} 学分占本学期 ${Math.round(item.weight * 100)}%，按${
        item.course.score !== null ? '已有成绩' : '保守估计'
      }估计 ${Math.round(item.estimate)} 分，提分空间约 ${Math.round(item.room)} 分，${item.risk}风险`,
    }))
    .sort((a, b) => b.priority - a.priority || b.course.credits - a.course.credits);
}
