// src/constants/certificateTemplate.ts

export interface CenterBrandingConfig {
  /** Tên tiếng Việt đầy đủ của trung tâm */
  nameVi: string;
  /** Tên tiếng Anh quốc tế */
  nameEn: string;
  /** Cơ quan chủ quản (nếu có) */
  governingBodyVi: string;
  governingBodyEn: string;
  /** Mã số đăng ký / Giấy phép đào tạo */
  licenseNumber: string;
  /** Địa chỉ & liên hệ hiển thị ở chân phôi hoặc trang xác thực */
  address: string;
  website: string;
  hotline: string;
  /** Đường dẫn logo & con dấu (đặt trong thư mục public/ hoặc URL CDN) */
  logoUrl: string;
  stampUrl?: string;
  /** Thông tin người ký chứng nhận */
  signer: {
    titleVi: string;
    titleEn: string;
    fullName: string;
    signatureUrl?: string;
  };
}

export interface CertificateScoreComponentConfig {
  key: string;
  labelVi: string;
  labelEn: string;
  maxScore: number;
  weight?: number;
}

export interface InternalCertificatePreset {
  /** Mã định danh nội bộ của loại chứng chỉ trung tâm cấp */
  code: string;
  /** Tiêu đề chính trên phôi */
  headingVi: string;
  headingEn: string;
  subHeadingVi: string;
  subHeadingEn: string;
  /** Lời văn chứng nhận */
  recognitionTextVi: string;
  recognitionTextEn: string;
  /** Cấu hình thang điểm & các đầu điểm thành phần */
  scoreScale: {
    minScore: number;
    maxScore: number;
    passingScore: number;
    unitLabel: string;
    components: CertificateScoreComponentConfig[];
  };
  /** Quy tắc xếp loại theo điểm tổng kết */
  gradeRules: Array<{
    minScore: number;
    labelVi: string;
    labelEn: string;
    cefrEquivalent?: string;
  }>;
  /** Thời hạn hiệu lực (tháng), null = vô thời hạn */
  validityMonths: number | null;
  /** Màu sắc chủ đạo cho phôi */
  theme: {
    primaryColor: string;
    accentColor: string;
    borderColor: string;
    backgroundTint: string;
  };
}

export interface ResolvedCertificatePayload {
  certificateNumber: string;
  issuedDate: string;
  expiryDate: string | null;
  center: CenterBrandingConfig;
  preset: InternalCertificatePreset;
  course: {
    id: number;
    code: string;
    title: string;
    courseType: 'ONLINE' | 'OFFLINE';
    totalSessions?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    instructorName?: string | null;
  };
  student: {
    studentCode: string;
    fullName: string;
    dateOfBirth?: string | null;
  };
  evaluation: {
    resultStatus: 'PASSED' | 'FAILED' | 'PENDING';
    certificateScore: number | null;
    cefrLevel?: string | null;
    gradeLabelVi: string;
    gradeLabelEn: string;
    componentScores: Array<{
      key: string;
      labelVi: string;
      labelEn: string;
      score: number | null;
      maxScore: number;
    }>;
  };
}

// ══════════════════════════════════════════════════════════════════════
// 1. THÔNG TIN ĐỊNH DANH TRUNG TÂM CẤP CHỨNG CHỈ
// ══════════════════════════════════════════════════════════════════════
export const CENTER_BRANDING: CenterBrandingConfig = {
  nameVi: 'TRUNG TÂM NGOẠI NGỮ & ĐÀO TẠO KỸ NĂNG QUỐC TẾ',
  nameEn: 'INTERNATIONAL LANGUAGE & SKILLS TRAINING CENTER',
  governingBodyVi: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO TP. HỒ CHÍ MINH',
  governingBodyEn: 'DEPARTMENT OF EDUCATION AND TRAINING',
  licenseNumber: 'GPĐK: 128/QĐ-SGDĐT',
  address: 'Khu Công Nghệ Cao, Phường Tăng Nhơn Phú, TP. Hồ Chí Minh',
  website: 'https://verify.academy.edu.vn',
  hotline: '1900 6868',
  logoUrl: '/images/center-logo.png',
  stampUrl: '/images/center-stamp.png',
  signer: {
    titleVi: 'GIÁM ĐỐC TRUNG TÂM',
    titleEn: 'CENTER DIRECTOR',
    fullName: 'ThS. NGUYỄN VĂN AN',
    signatureUrl: '/images/director-signature.png',
  },
};

// ══════════════════════════════════════════════════════════════════════
// 2. CẤU HÌNH MẪU CHỨNG CHỈ RIÊNG DO TRUNG TÂM CẤP
// ══════════════════════════════════════════════════════════════════════
export const INTERNAL_CERTIFICATE_PRESETS: Record<
  string,
  InternalCertificatePreset
> = {
  /** Mẫu mặc định: Chứng nhận hoàn thành khóa học & đánh giá năng lực nội bộ */
  CENTER_COMPLETION: {
    code: 'CERT-CENTER-COMPLETION',
    headingVi: 'CHỨNG NHẬN HOÀN THÀNH KHÓA HỌC',
    headingEn: 'CERTIFICATE OF COMPLETION',
    subHeadingVi: 'Chương trình đào tạo chuẩn năng lực đầu ra của Trung tâm',
    subHeadingEn: 'Certified Competency-Based Training Program',
    recognitionTextVi: 'Trân trọng chứng nhận học viên:',
    recognitionTextEn: 'This is to proudly certify that',
    scoreScale: {
      minScore: 0,
      maxScore: 10,
      passingScore: 5.0,
      unitLabel: 'điểm',
      components: [
        {
          key: 'listening',
          labelVi: 'Nghe (Listening)',
          labelEn: 'Listening',
          maxScore: 10,
          weight: 0.25,
        },
        {
          key: 'reading',
          labelVi: 'Đọc (Reading)',
          labelEn: 'Reading',
          maxScore: 10,
          weight: 0.25,
        },
        {
          key: 'writing',
          labelVi: 'Viết (Writing)',
          labelEn: 'Writing',
          maxScore: 10,
          weight: 0.25,
        },
        {
          key: 'speaking',
          labelVi: 'Nói (Speaking)',
          labelEn: 'Speaking',
          maxScore: 10,
          weight: 0.25,
        },
      ],
    },
    gradeRules: [
      { minScore: 9.0, labelVi: 'Xuất sắc', labelEn: 'Distinction', cefrEquivalent: 'C1' },
      { minScore: 8.0, labelVi: 'Giỏi', labelEn: 'Merit', cefrEquivalent: 'B2' },
      { minScore: 6.5, labelVi: 'Khá', labelEn: 'Credit', cefrEquivalent: 'B1' },
      { minScore: 5.0, labelVi: 'Đạt', labelEn: 'Pass', cefrEquivalent: 'A2' },
    ],
    validityMonths: null,
    theme: {
      primaryColor: '#1e3a8a',
      accentColor: '#b45309',
      borderColor: '#1e3a8a',
      backgroundTint: '#fdfcf8',
    },
  },

  /** Mẫu mở rộng: Chứng nhận năng lực ngoại ngữ 4 kỹ năng thang 10 (VSTEP nội bộ) */
  CENTER_ENGLISH_4_SKILLS: {
    code: 'CERT-CENTER-ENG4',
    headingVi: 'CHỨNG NHẬN NĂNG LỰC TIẾNG ANH TỔNG QUÁT',
    headingEn: 'CERTIFICATE OF ENGLISH PROFICIENCY',
    subHeadingVi: 'Đánh giá theo Khung năng lực ngoại ngữ 6 bậc (CEFR)',
    subHeadingEn: 'Assessed under the Common European Framework of Reference',
    recognitionTextVi: 'Chứng nhận học viên:',
    recognitionTextEn: 'This certifies that',
    scoreScale: {
      minScore: 0,
      maxScore: 10,
      passingScore: 4.0,
      unitLabel: 'điểm',
      components: [
        { key: 'listening', labelVi: 'Kỹ năng Nghe', labelEn: 'Listening', maxScore: 10 },
        { key: 'reading', labelVi: 'Kỹ năng Đọc', labelEn: 'Reading', maxScore: 10 },
        { key: 'writing', labelVi: 'Kỹ năng Viết', labelEn: 'Writing', maxScore: 10 },
        { key: 'speaking', labelVi: 'Kỹ năng Nói', labelEn: 'Speaking', maxScore: 10 },
      ],
    },
    gradeRules: [
      { minScore: 8.5, labelVi: 'Bậc 5 (C1)', labelEn: 'Level 5 (C1)', cefrEquivalent: 'C1' },
      { minScore: 6.0, labelVi: 'Bậc 4 (B2)', labelEn: 'Level 4 (B2)', cefrEquivalent: 'B2' },
      { minScore: 4.0, labelVi: 'Bậc 3 (B1)', labelEn: 'Level 3 (B1)', cefrEquivalent: 'B1' },
    ],
    validityMonths: 24,
    theme: {
      primaryColor: '#0f172a',
      accentColor: '#0369a1',
      borderColor: '#1d4ed8',
      backgroundTint: '#f8fafc',
    },
  },
};

export const DEFAULT_CENTER_CERTIFICATE_PRESET =
  INTERNAL_CERTIFICATE_PRESETS.CENTER_COMPLETION;

// ══════════════════════════════════════════════════════════════════════
// 3. HELPER GHÉP DỮ LIỆU KHÓA HỌC + HỌC VIÊN + ĐIỂM VÀO PHÔI CHỨNG CHỈ
// ══════════════════════════════════════════════════════════════════════
export function buildInternalCertificatePayload(params: {
  presetKey?: keyof typeof INTERNAL_CERTIFICATE_PRESETS;
  certificateNumber?: string;
  issuedDate?: string;
  course: {
    id: number;
    code: string;
    title: string;
    courseType: 'ONLINE' | 'OFFLINE';
    totalSessionsExpected?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    teacherName?: string | null;
  };
  student: {
    studentCode: string;
    fullName: string;
    dateOfBirth?: string | null;
  };
  scores?: Record<string, number | null | undefined>;
  certificateScore?: number | null;
  cefrLevel?: string | null;
  resultStatus?: 'PASSED' | 'FAILED' | 'PENDING';
}): ResolvedCertificatePayload {
  const preset =
    (params.presetKey && INTERNAL_CERTIFICATE_PRESETS[params.presetKey]) ||
    DEFAULT_CENTER_CERTIFICATE_PRESET;

  const componentScores = preset.scoreScale.components.map((comp) => {
    const rawVal = params.scores?.[comp.key];
    return {
      key: comp.key,
      labelVi: comp.labelVi,
      labelEn: comp.labelEn,
      score: typeof rawVal === 'number' && !Number.isNaN(rawVal) ? rawVal : null,
      maxScore: comp.maxScore,
    };
  });

  // Tự động tính điểm chứng chỉ nếu chưa truyền điểm tổng nhưng đã có điểm thành phần.
  const validScores = componentScores
    .map((c) => c.score)
    .filter((s): s is number => s !== null);

  const computedFinal =
    typeof params.certificateScore === 'number'
      ? params.certificateScore
      : validScores.length > 0
        ? Number(
            (
              validScores.reduce((sum, cur) => sum + cur, 0) / validScores.length
            ).toFixed(2),
          )
        : null;

  const matchedGrade =
    computedFinal !== null
      ? preset.gradeRules.find((r) => computedFinal >= r.minScore)
      : undefined;

  const resolvedStatus: 'PASSED' | 'FAILED' | 'PENDING' =
    params.resultStatus ||
    (computedFinal === null
      ? 'PENDING'
      : computedFinal >= preset.scoreScale.passingScore
        ? 'PASSED'
        : 'FAILED');

  return {
    certificateNumber:
      params.certificateNumber ||
      `${preset.code}-${params.course.code}-${params.student.studentCode}`,
    issuedDate: params.issuedDate || new Date().toISOString().slice(0, 10),
    expiryDate: null,
    center: CENTER_BRANDING,
    preset,
    course: {
      id: params.course.id,
      code: params.course.code,
      title: params.course.title,
      courseType: params.course.courseType,
      totalSessions: params.course.totalSessionsExpected ?? null,
      startDate: params.course.startDate ?? null,
      endDate: params.course.endDate ?? null,
      instructorName: params.course.teacherName ?? null,
    },
    student: {
      studentCode: params.student.studentCode,
      fullName: params.student.fullName,
      dateOfBirth: params.student.dateOfBirth ?? null,
    },
    evaluation: {
      resultStatus: resolvedStatus,
      certificateScore: computedFinal,
      cefrLevel: params.cefrLevel || matchedGrade?.cefrEquivalent || null,
      gradeLabelVi: matchedGrade?.labelVi || (resolvedStatus === 'PASSED' ? 'Đạt' : 'Chưa xếp loại'),
      gradeLabelEn: matchedGrade?.labelEn || (resolvedStatus === 'PASSED' ? 'Passed' : 'Unclassified'),
      componentScores,
    },
  };
}
