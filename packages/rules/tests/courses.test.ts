import { describe, expect, it } from 'vitest';
import { courseLeverage, reviewPriority } from '../src/courses';
import { course, policy } from './helpers';

const courses = [
  course({ id: 'a', name: '数据结构', credits: 4, status: 'in_progress', score: null }),
  course({ id: 'b', name: '操作系统', credits: 4, status: 'in_progress', score: null, expectedScore: 68 }),
  course({ id: 'c', name: '大学英语', credits: 2, status: 'in_progress', score: null, expectedScore: 86 }),
  course({ id: 'd', name: '微积分', credits: 5, status: 'completed', score: 88 }),
  course({ id: 'e', name: '人文素质选修', credits: 2, category: '任选', status: 'completed', score: 90 }),
];

describe('courseLeverage', () => {
  it('提高 10 分的拉动等于 10 × 学分 / 计入总学分，不计入的课为 0', () => {
    const leverage = courseLeverage(courses, policy());
    expect(leverage.d).toBeCloseTo((10 * 5) / 15, 6);
    expect(leverage.a).toBeCloseTo((10 * 4) / 15, 6);
    expect(leverage.e).toBe(0);
  });

  it('所有计入课程的拉动之和是 10 分', () => {
    const leverage = courseLeverage(courses, policy());
    const sum = courses.reduce((total, item) => total + leverage[item.id], 0);
    expect(sum).toBeCloseTo(10, 6);
  });
});

describe('reviewPriority', () => {
  const items = reviewPriority(courses, policy());

  it('只排在修课程，预估分低且学分高的排前面', () => {
    expect(items.map((item) => item.course.id)).toEqual(['b', 'a', 'c']);
    expect(items[0].risk).toBe('高');
  });

  it('优先级之和约等于 100，建议天数都是正数', () => {
    const total = items.reduce((sum, item) => sum + item.priority, 0);
    expect(total).toBeGreaterThan(95);
    expect(total).toBeLessThan(105);
    for (const item of items) expect(item.suggestedDays).toBeGreaterThanOrEqual(1);
  });

  it('没有在修课程时返回空', () => {
    expect(reviewPriority([courses[3]], policy())).toEqual([]);
  });
});
