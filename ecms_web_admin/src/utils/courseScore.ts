import type { CourseResponse } from '@/services/types/course';

import { getCertificateScoreRule } from '@/constants/certificate-score-rules';

export const DEFAULT_MAX_CERTIFICATE_SCORE = 100;
export const TOEIC_MAX_CERTIFICATE_SCORE = 990;

type ScoreScaleCourse = Pick<
  CourseResponse,
  'maxCertificateScore' | 'certificateTypeCode' | 'code' | 'displayCode' | 'title' | 'categoryName'
>;

/**
 * Backend trả maxCertificateScore; fallback theo mã khóa khi không có cấu hình thang điểm.
 */
export const resolveMaxCertificateScore = (course?: ScoreScaleCourse | null): number => {
  if (!course) return DEFAULT_MAX_CERTIFICATE_SCORE;
  const rule = getCertificateScoreRule(course.certificateTypeCode);
  if (rule) return rule.totalColumn.max;
  if (course.maxCertificateScore) return course.maxCertificateScore;
  return [course.code, course.displayCode, course.title, course.categoryName]
    .some((value) => value?.toUpperCase().includes('TOEIC'))
    ? TOEIC_MAX_CERTIFICATE_SCORE
    : DEFAULT_MAX_CERTIFICATE_SCORE;
};
