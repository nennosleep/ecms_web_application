// src/services/types/certificate/certificateType.ts

export type CertificateFamily = 'IELTS' | 'TOEIC' | 'TOEFL' | 'CEFR' | 'INTERNAL' | string;

export interface CefrRangeRule {
  min?: number;
  max?: number;
}

export interface CertificateTypeResponse {
  id: number;
  code: string;
  name: string;
  family: CertificateFamily;
  issuerName: string;
  validityMonths?: number | null;
  cefrMapping?: Record<string, CefrRangeRule | number>;
  defaultTemplateHtml?: string;
  defaultTemplateCss?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateTypeCreateRequest {
  code: string;
  name: string;
  family: CertificateFamily;
  issuerName: string;
  validityMonths?: number | null;
  cefrMapping?: Record<string, CefrRangeRule | number>;
  defaultTemplateHtml?: string;
  defaultTemplateCss?: string;
  isActive?: boolean;
}

export interface CertificateTypeUpdateRequest {
  name?: string;
  family?: CertificateFamily;
  issuerName?: string;
  validityMonths?: number | null;
  cefrMapping?: Record<string, CefrRangeRule | number>;
  defaultTemplateHtml?: string;
  defaultTemplateCss?: string;
  isActive?: boolean;
}