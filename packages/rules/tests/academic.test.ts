import { describe, expect, it } from 'vitest';
import { bonusTotal, compositeScore, curriculumProgress, requiredAverage, suggestedCourses, weightedScore, whatIf } from '../src/academic';
import { course, curriculum, policy } from './helpers';

const courses = [
  course({ id: 'm1', code: 'M1', name: '微积分', credits: 5, semester: 1, score: 88 }),
  course({ id: 'm2', code: 'M2', name: '数据结构', credits: 5, semester: 3, status: 'in_progress', score: null }),
  course({ id: 'm3', code: 'M3', name: '人工智能导论', credits: 4, category: '限选', semester: 3, status: 'in_progress', score: null }),
  course({ id: 'm4', code: 'M4', name: '人文素质选修', credits: 2, category: '任选', semester: 3, score: 90 }),
  course({ id: 'm5', code: 'M5', name: '工程训练', credits: 2, category: '实践', semester: 2, score: 58 }),
];

describe('weightedScore', () => {
  it('只计细则列入的类别和已出分的课程', () => {
    const result = weightedScore(courses, policy());
    expect(result.weighted).toBe(88);
    expect(result.countedCredits).toBe(5);
    expect(result.countedCourses).toBe(1);
  });

  it('没有已出分课程时为 null', () => {
    expect(weightedScore([courses[1]], policy()).weighted).toBeNull();
  });
});

describe('whatIf', () => {
  it('预期分越高总加权越高，在修课程计入', () => {
    const low = whatIf(courses, { m2: 70, m3: 70 }, policy());
    const high = whatIf(courses, { m2: 90, m3: 90 }, policy());
    expect(low.weighted).toBeCloseTo((88 * 5 + 70 * 9) / 14, 6);
    expect(high.weighted).toBeGreaterThan(low.weighted ?? 0);
    expect(high.countedCredits).toBe(14);
  });
});

describe('requiredAverage', () => {
  it('反推出的平均分代入后正好达到目标', () => {
    const need = requiredAverage(courses, 90, policy());
    expect(need.inProgressCourses).toBe(2);
    expect(need.feasible).toBe(true);
    const check = whatIf(courses, { m2: need.average ?? 0, m3: need.average ?? 0 }, policy());
    expect(check.weighted).toBeCloseTo(90, 6);
  });

  it('目标高到满分也达不到时判为不可行', () => {
    expect(requiredAverage(courses, 99, policy()).feasible).toBe(false);
  });
});

describe('curriculumProgress', () => {
  const progress = curriculumProgress(curriculum(), courses);

  it('挂科课程不计获得学分，单独列出', () => {
    const practice = progress.categories.find((item) => item.category === '实践');
    expect(practice?.earned).toBe(0);
    expect(progress.failed.map((item) => item.id)).toEqual(['m5']);
  });

  it('在修课程单独计，不算已修', () => {
    const required = progress.categories.find((item) => item.category === '必修');
    expect(required?.earned).toBe(5);
    expect(required?.inProgress).toBe(5);
    expect(required?.remaining).toBe(5);
  });

  it('任选已修满时进度为 100，剩余为 0', () => {
    const elective = progress.categories.find((item) => item.category === '任选');
    expect(elective?.percent).toBe(100);
    expect(elective?.remaining).toBe(0);
  });
});

describe('suggestedCourses', () => {
  it('只列本学期建议修且没修的课', () => {
    const result = suggestedCourses(curriculum(), '大二', courses);
    expect(result.map((item) => item.code)).toEqual([]);
    const fresh = suggestedCourses(curriculum(), '大二', []);
    expect(fresh.map((item) => item.code)).toEqual(['M2', 'M3', 'M4']);
  });
});


describe('bonusTotal / compositeScore', () => {
  it('加分只累加已填写的非负值', () => {
    expect(bonusTotal([{ name: 'A', bonus: 5 }, { name: 'B' }, { name: 'C', bonus: -3 }, { name: 'D', bonus: 1.5 }])).toBe(6.5);
  });

  it('综合成绩 = 加权 × 0.9 + 加分，加分封顶 10', () => {
    expect(compositeScore(88, 4)?.total).toBeCloseTo(83.2, 6);
    expect(compositeScore(88, 14)?.total).toBeCloseTo(89.2, 6);
    expect(compositeScore(88, 14)?.bonusRaw).toBe(14);
  });

  it('没有加权时返回 null', () => {
    expect(compositeScore(null, 5)).toBeNull();
  });
});
