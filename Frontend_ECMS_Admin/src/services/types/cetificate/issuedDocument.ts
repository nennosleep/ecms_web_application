// src/services/types/certificate/issuedDocument.ts

export type DocumentKind = 'CERTIFICATE' | 'TRANSCRIPT';

export type IssuedDocumentStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'ISSUED' | 'REVOKED';

export interface IssuedDocumentResponse {
  id: number;
  documentKind: DocumentKind;
  documentNo: string;
  certificateTypeId?: number | null;
  certificateTypeCode?: string | null;
  certificateTypeName?: string | null;
  studentId: number;
  studentCode: string;
  studentName: string;
  enrollmentId: number;
  courseId: number;
  courseCode: string;
  courseTitle: string;
  issuedAt?: string | null;
  issuedBy?: number | null;
  expiresAt?: string | null;
  status: IssuedDocumentStatus;
  expired: boolean;
  editable: boolean;
  downloadUrl?: string | null;
  verificationCode: string;
  verificationUrl?: string | null;
  snapshotData?: Record<string, unknown>;
  scores?: Record<string, unknown>;
  cefrLevel?: string | null;
  overallResult?: string | null;
  revokedAt?: string | null;
  revokedReason?: string | null;
  revokedBy?: number | null;
  createdAt: string;
}

export interface IssueDocumentRequest {
  enrollmentId: number;
  documentKind?: DocumentKind;
  scores?: Record<string, unknown>;
  cefrLevel?: string;
  overallResult?: string;
  templateHtml?: string;
  templateCss?: string;
}

export interface UpdateDraftDocumentRequest {
  scores?: Record<string, unknown>;
  cefrLevel?: string;
  overallResult?: string;
  templateHtml?: string;
  templateCss?: string;
}

export interface SubmitDocumentApprovalRequest {
  title?: string;
  description?: string;
}

export interface RevokeDocumentRequest {
  reason: string;
}

export interface DocumentVerificationResponse {
  valid: boolean;
  status: IssuedDocumentStatus;
  documentKind: DocumentKind;
  documentNo: string;
  verificationCode: string;
  studentName?: string;
  studentCode?: string;
  courseTitle?: string;
  courseCode?: string;
  certificateTypeName?: string;
  issuerName?: string;
  scores?: Record<string, unknown>;
  cefrLevel?: string | null;
  overallResult?: string | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
  expired: boolean;
  revokedAt?: string | null;
  revokedReason?: string | null;
  integrityVerified: boolean;
}

export interface ScoreImportRowError {
  row: number;
  enrollmentId?: number | null;
  studentName?: string;
  message: string;
}

export interface ScoreImportResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  errors: ScoreImportRowError[];
}