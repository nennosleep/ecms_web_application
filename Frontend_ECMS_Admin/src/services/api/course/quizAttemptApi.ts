// src/services/course/quizAttemptApi.ts
import api from '../axiosConfig';
import { API_ENDPOINT } from '@/constants/api-endpoint';
import type { RequestResponse } from '../../types/api';
import type {
  QuizSubmitRequest,
  QuizAttemptResponse,
} from '../../types/course/quizAttempt';

export const quizAttemptApi = {
  startAttempt: async (courseId: number, id: number): Promise<QuizAttemptResponse> => {
    const { data } = await api.post<RequestResponse<QuizAttemptResponse>>(
      API_ENDPOINT.QUIZ_START(courseId, id),
    );
    return data.data;
  },

  submitAttempt: async (
    courseId: number,
    id: number,
    attemptId: number,
    answers: Record<string, unknown>,
  ): Promise<QuizAttemptResponse> => {
    const body: QuizSubmitRequest = { attemptId, answers: JSON.stringify(answers) };
    const { data } = await api.post<RequestResponse<QuizAttemptResponse>>(
      API_ENDPOINT.QUIZ_SUBMIT(courseId, id),
      body,
    );
    return data.data;
  },

  getMyAttempts: async (courseId: number, id: number): Promise<QuizAttemptResponse[]> => {
    const { data } = await api.get<RequestResponse<QuizAttemptResponse[]>>(
      API_ENDPOINT.QUIZ_ATTEMPTS(courseId, id),
    );
    return data.data;
  },

  getAttemptDetail: async (
    courseId: number,
    id: number,
    attemptId: number,
  ): Promise<QuizAttemptResponse> => {
    const { data } = await api.get<RequestResponse<QuizAttemptResponse>>(
      API_ENDPOINT.QUIZ_ATTEMPT_DETAIL(courseId, id, attemptId),
    );
    return data.data;
  },
};