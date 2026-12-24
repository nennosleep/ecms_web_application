export type FaceMatchStatus = 'MATCHED' | 'UNCERTAIN' | 'UNKNOWN' | string;

export interface AiEnrollResponse {
  profileId: number;
  sampleId: number;
  externalStudentId: number;
  studentCode: string;
  detScore: number;
}

export interface AiMatchItem {
  faceIndex: number;
  bbox: number[];
  profileId: number | null;
  externalStudentId: number | null;
  studentCode: string | null;
  similarity: number | null;
  status: FaceMatchStatus;
}

export interface FaceAttendanceResultResponse {
  courseId: number;
  sessionId: number;
  requestId: string | null;
  detectedFacesCount: number;
  autoMarkedStudentIds: number[];
  reviewRequiredMatches: AiMatchItem[];
  sessionAttendance?: unknown;
}