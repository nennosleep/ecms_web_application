// src/constants/certificate-score-rules.ts

export type ScoreCalculationMethod =
  | 'SUM'
  | 'AVERAGE_ROUND_HALF'
  | 'WEIGHTED_AVERAGE';

export interface ScoreColumnRule {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  weight?: number;
  optional?: boolean;
}

export interface TotalColumnRule {
  key: 'total' | 'overall';
  label: string;
  min: number;
  max: number;
  step: number;
}

export interface CertificateScoreRule {
  code: string;
  name: string;
  columns: readonly ScoreColumnRule[];
  totalColumn: TotalColumnRule;
  method: ScoreCalculationMethod;
}

export const CERTIFICATE_SCORE_RULES = {
  TOEIC_LR: {
    code: 'TOEIC_LR',
    name: 'TOEIC Listening & Reading',
    columns: [
      { key: 'listening', label: 'Listening', min: 5, max: 495, step: 5 },
      { key: 'reading', label: 'Reading', min: 5, max: 495, step: 5 },
    ],
    totalColumn: { key: 'total', label: 'Tổng điểm (Total)', min: 10, max: 990, step: 5 },
    method: 'SUM',
  },
  TOEIC_4S: {
    code: 'TOEIC_4S',
    name: 'TOEIC 4 kỹ năng',
    columns: [
      { key: 'listening', label: 'Listening', min: 5, max: 495, step: 5 },
      { key: 'reading', label: 'Reading', min: 5, max: 495, step: 5 },
      { key: 'speaking', label: 'Speaking', min: 0, max: 200, step: 10 },
      { key: 'writing', label: 'Writing', min: 0, max: 200, step: 10 },
    ],
    totalColumn: { key: 'total', label: 'Tổng điểm (Total)', min: 10, max: 1390, step: 5 },
    method: 'SUM',
  },
  IELTS_ACAD: {
    code: 'IELTS_ACAD',
    name: 'IELTS Academic',
    columns: [
      { key: 'listening', label: 'Listening', min: 1, max: 9, step: 0.5 },
      { key: 'reading', label: 'Reading', min: 1, max: 9, step: 0.5 },
      { key: 'writing', label: 'Writing', min: 1, max: 9, step: 0.5 },
      { key: 'speaking', label: 'Speaking', min: 1, max: 9, step: 0.5 },
    ],
    totalColumn: { key: 'overall', label: 'Overall Band', min: 1, max: 9, step: 0.5 },
    method: 'AVERAGE_ROUND_HALF',
  },
  IELTS_GEN: {
    code: 'IELTS_GEN',
    name: 'IELTS General Training',
    columns: [
      { key: 'listening', label: 'Listening', min: 1, max: 9, step: 0.5 },
      { key: 'reading', label: 'Reading', min: 1, max: 9, step: 0.5 },
      { key: 'writing', label: 'Writing', min: 1, max: 9, step: 0.5 },
      { key: 'speaking', label: 'Speaking', min: 1, max: 9, step: 0.5 },
    ],
    totalColumn: { key: 'overall', label: 'Overall Band', min: 1, max: 9, step: 0.5 },
    method: 'AVERAGE_ROUND_HALF',
  },
  TOEFL_IBT: {
    code: 'TOEFL_IBT',
    name: 'TOEFL iBT',
    columns: [
      { key: 'reading', label: 'Reading', min: 0, max: 30, step: 1 },
      { key: 'listening', label: 'Listening', min: 0, max: 30, step: 1 },
      { key: 'speaking', label: 'Speaking', min: 0, max: 30, step: 1 },
      { key: 'writing', label: 'Writing', min: 0, max: 30, step: 1 },
    ],
    totalColumn: { key: 'total', label: 'Tổng điểm (Total)', min: 0, max: 120, step: 1 },
    method: 'SUM',
  },
  VSTEP_6B: {
    code: 'VSTEP_6B',
    name: 'VSTEP (Bậc 3–5)',
    columns: [
      { key: 'listening', label: 'Listening', min: 0, max: 10, step: 0.5 },
      { key: 'reading', label: 'Reading', min: 0, max: 10, step: 0.5 },
      { key: 'writing', label: 'Writing', min: 0, max: 10, step: 0.5 },
      { key: 'speaking', label: 'Speaking', min: 0, max: 10, step: 0.5 },
    ],
    totalColumn: { key: 'overall', label: 'Điểm tổng (Overall)', min: 0, max: 10, step: 0.5 },
    method: 'AVERAGE_ROUND_HALF',
  },
  INT_COMPLETION: {
    code: 'INT_COMPLETION',
    name: 'Chứng nhận nội bộ',
    columns: [
      { key: 'attendance', label: 'Chuyên cần (Attendance)', min: 0, max: 10, step: 0.1, weight: 0.2 },
      { key: 'midterm', label: 'Giữa kỳ (Midterm)', min: 0, max: 10, step: 0.1, weight: 0.3, optional: true },
      { key: 'final', label: 'Cuối kỳ (Final)', min: 0, max: 10, step: 0.1, weight: 0.5 },
    ],
    totalColumn: { key: 'overall', label: 'Điểm tổng kết (Overall)', min: 0, max: 10, step: 0.1 },
    method: 'WEIGHTED_AVERAGE',
  },
} as const satisfies Record<string, CertificateScoreRule>;

export type CertificateRuleCode = keyof typeof CERTIFICATE_SCORE_RULES;

/** Lấy quy ước điểm theo mã loại chứng chỉ (không phân biệt hoa/thường). */
export function getCertificateScoreRule(code?: string | null): CertificateScoreRule | null {
  if (!code) return null;
  const normalized = code.trim().toUpperCase() as CertificateRuleCode;
  return CERTIFICATE_SCORE_RULES[normalized] ?? null;
}

/** Tính điểm tổng / overall tự động theo đúng quy ước chuẩn. */
export function calculateRuleTotalScore(
  rule: CertificateScoreRule,
  scores: Record<string, number | undefined | null>,
): number | undefined {
  if (rule.method === 'SUM') {
    const requiredCols = rule.columns.filter((c) => !c.optional);
    const hasAllRequired = requiredCols.every(
      (c) => typeof scores[c.key] === 'number' && !Number.isNaN(scores[c.key]),
    );
    if (!hasAllRequired) return undefined;

    const sum = rule.columns.reduce((acc, col) => {
      const v = scores[col.key];
      return typeof v === 'number' && !Number.isNaN(v) ? acc + v : acc;
    }, 0);
    return Number(sum.toFixed(2));
  }

  if (rule.method === 'AVERAGE_ROUND_HALF') {
    const requiredCols = rule.columns.filter((c) => !c.optional);
    const values = requiredCols
      .map((c) => scores[c.key])
      .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));

    if (values.length < requiredCols.length || values.length === 0) return undefined;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    // Làm tròn tới 0.5 gần nhất (chuẩn IELTS / VSTEP)
    return Math.round(avg * 2) / 2;
  }

  if (rule.method === 'WEIGHTED_AVERAGE') {
    const requiredCols = rule.columns.filter((c) => !c.optional);
    const hasAllRequired = requiredCols.every(
      (c) => typeof scores[c.key] === 'number' && !Number.isNaN(scores[c.key]),
    );
    if (!hasAllRequired) return undefined;

    let weightedSum = 0;
    let totalWeight = 0;

    rule.columns.forEach((col) => {
      const val = scores[col.key];
      const w = col.weight ?? 0;
      if (typeof val === 'number' && !Number.isNaN(val) && w > 0) {
        weightedSum += val * w;
        totalWeight += w;
      }
    });

    if (totalWeight <= 0) return undefined;
    return Number((weightedSum / totalWeight).toFixed(1));
  }

  return undefined;
}