import { useMemo } from 'react';
import {
  countedCourses, curriculumProgress, presentCompetition, requiredAverage, weightedScore,
  type ChatContext,
} from '@hustorbit/rules';
import { curriculumRecords, matchCurriculum, policyRecords, scenarioCourseID, useAcademicCatalog } from './academic-data';
import type { AgentAcademicContext } from './api';
import { competitionFromAPI, rankingFromAPI, type CompetitionList } from './competition-data';
import { useResource } from './resources';
import { semesterOfEnrollment, useApp, useBingyan } from './store';

export function useAgentContext() {
  const { api, account, profile, target, profileRecord, consent, personalization, recommendationScope } = useApp();
  const { policy, curriculum, published, assigned, modules, details, policies, general, memberships } = useAcademicCatalog();
  const { courses, grades, draftCourses, feed } = useBingyan();
  const list = useResource<CompetitionList>(api, account ? '/competitions' : null, recommendationScope);

  return useMemo(() => {
    const matched = matchCurriculum(courses, curriculum, assigned, modules, semesterOfEnrollment(profileRecord?.enrollmentYear));
    const counted = policyRecords(matched, published, profileRecord?.enrollmentYear);
    const weighted = weightedScore(counted, policy);
    const ranked = list.data?.groups.flatMap(({ items }) =>
      items.map((item) => presentCompetition(competitionFromAPI(item), list.data!.asOf, rankingFromAPI(item)))) ?? [];
    const preset: ChatContext | null = profile && list.data ? { profile, policy, curriculum, courses: counted, ranked, weighted, target } : null;

    if (!personalization || !consent?.shareGrades || !grades.data || grades.loading ||
        policies.loading || policies.error || (!published && !general.data) || details.loading || memberships.loading) {
      return { preset };
    }
    const policyId = published?.id ?? 'general';
    const academic: AgentAcademicContext = {
      weighted: { score: weighted.weighted, credits: weighted.countedCredits, courses: weighted.countedCourses },
      policyId,
      precision: Math.max(0, Math.min(10, published?.precision ?? general.data?.precision ?? 2)),
    };
    if (consent.shareProfile) {
      academic.target = target;
      academic.policyLabel = published ? `${policy.collegeName} ${published.cohort} 届学业口径` : '通用百分制加权估算';
    }
    if (consent.shareCourses && draftCourses.data && !draftCourses.loading && !feed.loading) {
      const adjustable = countedCourses(counted, policy).filter((course) => course.status === 'in_progress');
      academic.inProgress = adjustable.slice(0, 30).map((course) => ({
        id: scenarioCourseID(course), name: course.name, term: course.term, credits: course.credits,
      }));
      if (consent.shareProfile && !feed.error) {
        const result = requiredAverage(counted, target, policy);
        academic.requiredAverage = result.average ?? undefined;
        const data = details.data;
        if (data && !memberships.error) {
          const progress = curriculumProgress(curriculum, curriculumRecords(matched, curriculum));
          academic.progress = {
            curriculumId: data.id, version: data.version, required: progress.required, earned: progress.earned,
            inProgress: progress.inProgress, remaining: progress.remaining,
            categories: progress.categories.map(({ category, required, earned, inProgress, remaining }) =>
              ({ category, required, earned, inProgress, remaining })),
          };
        }
      }
    }
    return { preset, academic };
  }, [profile, profileRecord?.enrollmentYear, target, courses, list.data, curriculum, policy, published, assigned, modules,
    personalization, consent, grades.data, grades.loading, policies.loading, policies.error, general.data,
    details.data, details.loading, memberships.loading, memberships.error, draftCourses.data, draftCourses.loading, feed.loading, feed.error]);
}
