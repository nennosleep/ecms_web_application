import type { EnrollmentStatus } from '@/services/types/enrollment';

export type EnrollmentStatusFilter = EnrollmentStatus | 'COMPLETED_PASSED' | 'COMPLETED_FAILED';

/** Nhãn tiếng Việt cho trạng thái ghi danh — dùng thống nhất toàn bộ UI admin. */
export const ENROLLMENT_STATUS_LABEL: Record<EnrollmentStatus, string> = {
  PENDING: 'Chờ khai giảng',
  ACTIVE: 'Đang học',
  RESERVED: 'Bảo lưu',
  TERMINATED: 'Chấm dứt ghi danh',
  COMPLETED: 'Hoàn thành',
};

export const ENROLLMENT_STATUS_COLOR: Record<EnrollmentStatus, string> = {
  PENDING: 'gold',
  ACTIVE: 'green',
  RESERVED: 'blue',
  TERMINATED: 'default',
  COMPLETED: 'purple',
};

export const ENROLLMENT_STATUS_OPTIONS = (
  Object.keys(ENROLLMENT_STATUS_LABEL) as EnrollmentStatus[]
).map((value) => ({ value, label: ENROLLMENT_STATUS_LABEL[value] }));

export const ENROLLMENT_STATUS_FILTER_OPTIONS: Array<{ value: EnrollmentStatusFilter; label: string }> = [
  ...ENROLLMENT_STATUS_OPTIONS,
  { value: 'COMPLETED_PASSED', label: 'Hoàn thành (Đạt)' },
  { value: 'COMPLETED_FAILED', label: 'Hoàn thành (Không đạt)' },
];

export const ENROLLMENT_STATUS_FLOW =
  'Chờ khai giảng → Đang học → Hoàn thành (Đạt / Không đạt) · Đang học ⇄ Bảo lưu · Bất kỳ → Chấm dứt ghi danh';

export const HOLD_REASON_PRESETS = [
  'Học viên xin tạm nghỉ',
  'Học viên bận việc gia đình',
  'Học viên ốm / điều trị',
  'Theo yêu cầu của phụ huynh',
  'Lý do khác',
];

export const TERMINATE_REASON_PRESETS = [
  'Chuyển khóa',
  'Quá hạn bảo lưu (mất liên lạc)',
  'Hết hạn bảo lưu - Học viên báo nghỉ',
  'Học viên bỏ học',
  'Lý do khác',
];
