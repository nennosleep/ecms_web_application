import api from '../api/axiosConfig';
import { API_ENDPOINT } from '@/constants/api-endpoint';
import type { RequestResponse } from '../../services/types/api';
import type {
  AiEnrollResponse,
  FaceAttendanceResultResponse,
} from '../types/face';

export const faceAttendanceApi = {
  enrollStudentFace: async (
    studentId: number,
    image: File | Blob,
    fileName = 'student-face.jpg',
  ): Promise<AiEnrollResponse> => {
    const formData = new FormData();
    formData.append('image', image, fileName);

    const { data } = await api.post<RequestResponse<AiEnrollResponse>>(
      API_ENDPOINT.FACE_ENROLL_STUDENT(studentId),
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    );
    return data.data;
  },

  recognizeSessionAttendance: async (
    courseId: number,
    sessionId: number,
    image: File | Blob,
    fileName = 'session-attendance.jpg',
  ): Promise<FaceAttendanceResultResponse> => {
    const formData = new FormData();
    formData.append('image', image, fileName);

    const { data } = await api.post<RequestResponse<FaceAttendanceResultResponse>>(
      API_ENDPOINT.FACE_RECOGNIZE_SESSION(courseId, sessionId),
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    );
    return data.data;
  },
};