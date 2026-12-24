// src/services/certificate/issuedDocumentApi.ts
import api from '../axiosConfig';
import { API_ENDPOINT } from '@/constants/api-endpoint';
import type { RequestResponse } from '../../types/api';
import type { RequestDetailResponse } from '../../types/request/request';
import type {
  IssuedDocumentResponse,
  IssueDocumentRequest,
  UpdateDraftDocumentRequest,
  SubmitDocumentApprovalRequest,
  RevokeDocumentRequest,
  DocumentVerificationResponse,
  DocumentKind,
  IssuedDocumentStatus,
  ScoreImportResult,
} from '../../types/cetificate/issuedDocument';

// Helper function để bóc tách data an toàn (hỗ trợ cả mảng trực tiếp, data.data, hoặc phân trang)
const extractArray = <T>(data: any): T[] => {
  const raw = data?.data ?? data;
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.content)) return raw.content;
  return [];
};

// Helper function cho object đơn lẻ
const extractObject = <T>(data: any): T => {
  return (data?.data ?? data) as T;
};

export const issuedDocumentApi = {
  /** 1. Tạo bản nháp bảng điểm / chứng chỉ (DRAFT) */
  createDraft: async (payload: IssueDocumentRequest): Promise<IssuedDocumentResponse> => {
    const { data } = await api.post<any>(API_ENDPOINT.ISSUED_DOCUMENT_DRAFT, payload);
    return extractObject<IssuedDocumentResponse>(data);
  },

  /** 2. Cập nhật điểm số / xếp loại trên bản nháp (DRAFT) */
  updateDraft: async (
    id: number,
    payload: UpdateDraftDocumentRequest,
  ): Promise<IssuedDocumentResponse> => {
    const { data } = await api.put<any>(API_ENDPOINT.ISSUED_DOCUMENT_DRAFT_DETAIL(id), payload);
    return extractObject<IssuedDocumentResponse>(data);
  },

  /** 3. Xóa bản nháp (DRAFT) */
  deleteDraft: async (id: number): Promise<void> => {
    await api.delete(API_ENDPOINT.ISSUED_DOCUMENT_DRAFT_DETAIL(id));
  },

  /** 4. Gửi yêu cầu phê duyệt sang module Request (DRAFT -> PENDING_APPROVAL) */
  submitForApproval: async (
    id: number,
    payload?: SubmitDocumentApprovalRequest,
  ): Promise<RequestDetailResponse> => {
    const { data } = await api.post<any>(
      API_ENDPOINT.ISSUED_DOCUMENT_SUBMIT_APPROVAL(id),
      payload ?? {},
    );
    return extractObject<RequestDetailResponse>(data);
  },

  /** 4b. Gửi duyệt danh sách chứng chỉ bản nháp của cả khóa học */
  submitCourseForApproval: async (
    courseId: number,
    payload?: SubmitDocumentApprovalRequest,
  ): Promise<RequestDetailResponse> => {
    const { data } = await api.post<any>(
      API_ENDPOINT.ISSUED_DOCUMENTS_SUBMIT_COURSE_APPROVAL(courseId),
      payload ?? {},
    );
    return extractObject<RequestDetailResponse>(data);
  },

  /** 5. Chốt phát hành chính thức bản nháp / chờ duyệt -> ISSUED & sinh PDF */
  publish: async (id: number): Promise<IssuedDocumentResponse> => {
    const { data } = await api.post<any>(API_ENDPOINT.ISSUED_DOCUMENT_PUBLISH(id));
    return extractObject<IssuedDocumentResponse>(data);
  },

  /** 6. Cấp & phát hành trực tiếp 1 bước cho 1 enrollment (ISSUED) */
  issueDirect: async (payload: IssueDocumentRequest): Promise<IssuedDocumentResponse> => {
    const { data } = await api.post<any>(API_ENDPOINT.ISSUED_DOCUMENTS, payload);
    return extractObject<IssuedDocumentResponse>(data);
  },

  /** 7. Tạo nháp hoặc cấp hàng loạt cho toàn bộ học viên đã COMPLETED của khóa học */
  issueBulkForCourse: async (
    courseId: number,
    params?: { documentKind?: DocumentKind; asDraft?: boolean },
  ): Promise<IssuedDocumentResponse[]> => {
    const { data } = await api.post<any>(
      API_ENDPOINT.ISSUED_DOCUMENTS_BULK_COURSE(courseId),
      null,
      { params },
    );
    return extractArray<IssuedDocumentResponse>(data);
  },

  /** 8. Thu hồi văn bằng đã phát hành (ISSUED -> REVOKED) */
  revoke: async (
    id: number,
    payload: RevokeDocumentRequest,
  ): Promise<IssuedDocumentResponse> => {
    const { data } = await api.patch<any>(API_ENDPOINT.ISSUED_DOCUMENT_REVOKE(id), payload);
    return extractObject<IssuedDocumentResponse>(data);
  },

  /** 9. Tải file Excel mẫu nhập điểm chứng chỉ của khóa học (Blob) */
  downloadScoreTemplateBlob: async (courseId: number): Promise<Blob> => {
    const { data } = await api.get<Blob>(
      API_ENDPOINT.ISSUED_DOCUMENT_SCORE_TEMPLATE(courseId),
      { responseType: 'blob' },
    );
    return data;
  },

  /** 10. Import bảng điểm chứng chỉ hàng loạt từ file Excel (.xlsx) */
  importScoresExcel: async (
    courseId: number,
    file: File,
  ): Promise<ScoreImportResult> => {
    const formData = new FormData();
    formData.append('file', file);

    const { data } = await api.post<any>(
      API_ENDPOINT.ISSUED_DOCUMENT_IMPORT_SCORES(courseId),
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    );

    if (data && typeof data === 'object' && 'totalRows' in data) {
      return data as ScoreImportResult;
    }
    return extractObject<ScoreImportResult>(data);
  },

  /** Xem chi tiết 1 văn bằng */
  getById: async (id: number): Promise<IssuedDocumentResponse> => {
    const { data } = await api.get<any>(API_ENDPOINT.ISSUED_DOCUMENT_DETAIL(id));
    return extractObject<IssuedDocumentResponse>(data);
  },

  /** Danh sách văn bằng trong 1 khóa học (lọc theo loại & trạng thái) */
  getByCourse: async (
    courseId: number,
    params?: { documentKind?: DocumentKind; status?: IssuedDocumentStatus },
  ): Promise<IssuedDocumentResponse[]> => {
    const { data } = await api.get<any>(
      API_ENDPOINT.ISSUED_DOCUMENTS_BY_COURSE(courseId),
      { params },
    );
    return extractArray<IssuedDocumentResponse>(data);
  },

  /** Danh sách văn bằng của 1 học viên */
  getByStudent: async (studentId: number): Promise<IssuedDocumentResponse[]> => {
    const { data } = await api.get<any>(
      API_ENDPOINT.ISSUED_DOCUMENTS_BY_STUDENT(studentId),
    );
    return extractArray<IssuedDocumentResponse>(data);
  },

  /** Danh sách văn bằng của học viên đang đăng nhập */
  getMyDocuments: async (): Promise<IssuedDocumentResponse[]> => {
    const { data } = await api.get<any>(API_ENDPOINT.ISSUED_DOCUMENTS_MY);
    return extractArray<IssuedDocumentResponse>(data);
  },

  /** Xem trước PDF văn bằng (bản nháp/chờ duyệt, chưa cần phát hành) */
  previewPdfBlob: async (id: number): Promise<Blob> => {
    const { data } = await api.get<Blob>(
      API_ENDPOINT.ISSUED_DOCUMENT_PREVIEW(id),
      { responseType: 'blob' },
    );
    return data;
  },

  /** Tải file PDF văn bằng (trả về Blob để mở tab mới hoặc save file) */
  downloadPdfBlob: async (id: number): Promise<Blob> => {
    const { data } = await api.get<Blob>(
      API_ENDPOINT.ISSUED_DOCUMENT_DOWNLOAD(id),
      { responseType: 'blob' },
    );
    return data;
  },

  /** Xác thực công khai qua mã QR / verificationCode */
  verifyPublic: async (verificationCode: string): Promise<DocumentVerificationResponse> => {
    const { data } = await api.get<any>(
      API_ENDPOINT.ISSUED_DOCUMENT_PUBLIC_VERIFY(verificationCode),
    );
    return extractObject<DocumentVerificationResponse>(data);
  },
};