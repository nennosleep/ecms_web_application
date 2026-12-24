// src/services/certificate/certificateTypeApi.ts
import api from '../axiosConfig';
import { API_ENDPOINT } from '@/constants/api-endpoint';
import type { RequestResponse } from '../../types/api';
import type {
  CertificateTypeResponse,
  CertificateTypeCreateRequest,
  CertificateTypeUpdateRequest,
} from '../../types/cetificate/certificateType';

const unwrap = <T>(raw: T | RequestResponse<T>): T => {
  if (raw && typeof raw === 'object' && 'data' in raw && (raw as RequestResponse<T>).data !== undefined) {
    return (raw as RequestResponse<T>).data;
  }
  return raw as T;
};

export const certificateTypeApi = {
  getAll: async (): Promise<CertificateTypeResponse[]> => {
    const { data } = await api.get<CertificateTypeResponse[] | RequestResponse<CertificateTypeResponse[]>>(
      API_ENDPOINT.CERTIFICATE_TYPES,
    );
    return unwrap(data);
  },

  getActive: async (): Promise<CertificateTypeResponse[]> => {
    const { data } = await api.get<CertificateTypeResponse[] | RequestResponse<CertificateTypeResponse[]>>(
      API_ENDPOINT.CERTIFICATE_TYPES_ACTIVE,
    );
    return unwrap(data);
  },

  getById: async (id: number): Promise<CertificateTypeResponse> => {
    const { data } = await api.get<CertificateTypeResponse | RequestResponse<CertificateTypeResponse>>(
      API_ENDPOINT.CERTIFICATE_TYPE_DETAIL(id),
    );
    return unwrap(data);
  },

  create: async (payload: CertificateTypeCreateRequest): Promise<CertificateTypeResponse> => {
    const { data } = await api.post<CertificateTypeResponse | RequestResponse<CertificateTypeResponse>>(
      API_ENDPOINT.CERTIFICATE_TYPES,
      payload,
    );
    return unwrap(data);
  },

  update: async (
    id: number,
    payload: CertificateTypeUpdateRequest,
  ): Promise<CertificateTypeResponse> => {
    const { data } = await api.put<CertificateTypeResponse | RequestResponse<CertificateTypeResponse>>(
      API_ENDPOINT.CERTIFICATE_TYPE_DETAIL(id),
      payload,
    );
    return unwrap(data);
  },

  toggleStatus: async (id: number, isActive: boolean): Promise<CertificateTypeResponse> => {
    const { data } = await api.patch<CertificateTypeResponse | RequestResponse<CertificateTypeResponse>>(
      API_ENDPOINT.CERTIFICATE_TYPE_STATUS(id),
      null,
      { params: { isActive } },
    );
    return unwrap(data);
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(API_ENDPOINT.CERTIFICATE_TYPE_DETAIL(id));
  },
};