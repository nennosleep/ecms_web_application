// src/services/types/course/quizAttempt.ts
import type { QuizAttemptStatus } from './enums';
import type { QuizQuestionView } from './quiz';

export interface QuizAttemptResponse {
  id: number;
  accountId: number;
  courseId: number;
  resourceId: number;
  attemptNumber: number;
  questionIds?: number[];
  score?: number;
  maxScore?: number;
  passingScore?: number;
  isPassed?: boolean;
  status: QuizAttemptStatus;
  startedAt: string;
  submittedAt?: string;
  timeSpent?: number;
  questions?: QuizQuestionView[];
  answers?: Record<string, unknown>;
}

export interface QuizSubmitRequest {
  attemptId: number;
  answers: string;
}