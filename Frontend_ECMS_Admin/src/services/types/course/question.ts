import type { QuestionStatus, QuestionType } from './enums';

export interface QuestionResponse {
  id: number;
  courseId: number;
  lessonId?: number | null;
  lessonTitle?: string | null;
  questionType: QuestionType;
  content: string;
  options?: string[];
  correctAnswer?: string[];
  explanation?: string;
  hashtag?: string;
  points: number;
  orderIndex: number;
  status: QuestionStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * Request tạo/cập nhật câu hỏi — gửi tới:
 *   POST /api/courses/{courseId}/questions
 *   PUT  /api/courses/{courseId}/questions/{id}
 *
 * - `lessonId` là tùy chọn (`null` hoặc bỏ trống = câu hỏi kho chung của khóa học).
 * - Bắt buộc: `questionType`, `content`.
 */
export interface QuestionCreateRequest {
  lessonId?: number | null;
  questionType: QuestionType;
  content: string;
  options?: string[];
  correctAnswer?: string[];
  explanation?: string;
  hashtag?: string;
  points?: number;
  orderIndex?: number;
  status?: QuestionStatus;
}

export interface QuestionImportRowError {
  rowNumber: number;
  content: string;
  reason: string;
}

export interface QuestionImportResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  errors: QuestionImportRowError[];
}

export interface QuestionLecturerSearchParams {
  accountId: number;
  /** true = lấy toàn bộ khóa của giảng viên, false = chỉ khóa hiện tại */
  allCourses?: boolean;
  lessonId?: number;
  questionType?: string;
  status?: string;
  hashtag?: string;
  search?: string;
  page?: number;
  size?: number;
}