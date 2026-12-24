export type StudentStatus = 'ACTIVE' | 'INACTIVE';

export interface Student {
  id: number;
  studentCode: string;
  leadId?: number;
  userId?: number;
  fullName: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  address?: string;
  status: StudentStatus;
  hasAccount?: boolean;
  isAccountLocked?: boolean;
  /** Cờ cảnh báo nguy cơ nghỉ học (BE tính từ điểm danh) */
  attendanceRisk?: boolean;
  attendanceRiskReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentAccountLockPayload {
  isLocked: boolean;
  reason?: string;
}

export interface Guardian {
  id: number;
  studentId: number;
  fullName: string;
  relationship: string;
  phone: string;
  email?: string;
}

export interface StudentStatusLog {
  id: number;
  studentId: number;
  oldStatus?: string;
  newStatus: string;
  reason?: string;
  changedBy?: number;
  changedAt: string;
}

export interface AcademicHistory {
  id: number;
  studentId: number;
  leadId?: number;
  enrollmentId?: number;
  courseId?: number;
  classId?: number;
  finalGrade?: number;
  createdAt: string;
}

// ── Hồ sơ 360° ──
export interface StudentUpcomingSession {
  sessionId: number;
  sessionNumber?: number;
  title?: string;
  startTime: string;
  endTime?: string;
  roomName?: string;
}

export interface StudentEnrollmentSummary {
  enrollmentId: number;
  courseId: number;
  courseCode?: string;
  courseTitle?: string;
  courseType?: string;
  status: string;
  enrolledAt?: string;
  totalMarkedSessions: number;
  presentCount: number;
  absentCount: number;
  excusedCount: number;
  attendanceRate: number;
  consecutiveAbsences: number;
  atRisk: boolean;
  upcomingSessions?: StudentUpcomingSession[];
}

export interface StudentPlacementTest {
  testStatus?: string;
  testScore?: number;
  recommendedLevel?: string;
  evaluatedAt?: string;
  notes?: string;
}

export interface StudentQuizResult {
  attemptId: number;
  courseTitle?: string;
  quizTitle?: string;
  score?: number;
  maxScore?: number;
  isPassed?: boolean;
  submittedAt?: string;
}

export interface StudentCertificate {
  id: number;
  documentKind?: string;
  documentNo?: string;
  courseTitle?: string;
  cefrLevel?: string;
  overallResult?: string;
  issuedAt?: string;
  status?: string;
  pdfUrl?: string;
}

export interface StudentInvoiceSummary {
  id: number;
  invoiceCode?: string;
  courseTitle?: string;
  amount?: number;
  status: string;
  type?: string;
  paymentMethod?: string;
  dueAt?: string;
  paidAt?: string;
  createdAt?: string;
}

export interface StudentDetail extends Student {
  guardians: Guardian[];
  academicHistories: AcademicHistory[];
  statusLogs: StudentStatusLog[];
  enrollments?: StudentEnrollmentSummary[];
  placementTest?: StudentPlacementTest | null;
  quizResults?: StudentQuizResult[];
  certificates?: StudentCertificate[];
  invoices?: StudentInvoiceSummary[];
  totalPaidAmount?: number;
  totalPendingAmount?: number;
}

// ── Gửi báo cáo cho phụ huynh ──
export type GuardianReportType = 'ATTENDANCE' | 'ACADEMIC' | 'TUITION' | 'FULL_REPORT' | 'CUSTOM';

export interface GuardianReportPayload {
  reportType: GuardianReportType;
  customSubject?: string;
  customNote?: string;
}

export interface BulkGuardianReportPayload extends GuardianReportPayload {
  courseId: number;
}

export type NotifyResult = Record<string, unknown>;

export interface StudentFilterParams {
  search?: string;
  status?: StudentStatus;
  courseId?: number;
  page?: number;
  size?: number;
  sortBy?: string;
  direction?: 'asc' | 'desc';
}

export interface StudentCreatePayload {
  studentCode?: string;
  leadId?: number;
  userId?: number;
  fullName: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  address?: string;
  status?: StudentStatus;
}

export interface StudentUpdatePayload {
  fullName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  address?: string;
  userId?: number;
  status?: StudentStatus;
  password?: string;
}

export interface StudentConvertFromLeadPayload {
  leadId: number;
  courseId?: number;
  classId?: number;
  note?: string;
}

export interface StudentStatusChangePayload {
  status: StudentStatus;
  reason: string;
}

export interface GuardianPayload {
  fullName: string;
  relationship: string;
  phone: string;
  email?: string;
}

