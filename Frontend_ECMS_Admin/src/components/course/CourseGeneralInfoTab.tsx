// src/components/course/CourseGeneralInfoTab.tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Typography,
  Space,
  Button,
  Tag,
  Popover,
  DatePicker,
  TimePicker,
  Checkbox,
  Spin,
  Image,
  Upload,
  Input,
  Select,
  Tooltip,
} from 'antd';
import {
  EditOutlined,
  TeamOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  UploadOutlined,
  DeleteOutlined,
  EyeOutlined,
  PictureOutlined,
  PlusOutlined,
  FileTextOutlined,
  LockOutlined,
  ClockCircleOutlined,
  CalendarOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import toast from 'react-hot-toast';

import StatusTag from '@/components/common/StatusTag';
import MoneyDisplay from '@/components/common/MoneyDisplay';
import InlineDraftField from '@/components/common/InlineDraftField';
import CourseScheduleConflictAlert from './CourseScheduleConflictAlert';
import { courseApi, categoryApi, roomApi } from '@/services/api/course';
import { fileApi, extractFileUrl } from '@/services/api/files';
import { adminUserApi } from '@/services/api/admin';
import { certificateTypeApi } from '@/services/api/certificate/certificate_type';
import { showError } from '@/utils/errorHelper';
import {
  SCHEDULE_TEMPLATES,
  type ScheduleTemplateCode,
} from '@/constants/schedule-templates';
import type {
  CourseDetailResponse,
  CourseUpdateRequest,
  CourseOfflineInfoRequest,
  CategoryResponse,
  RoomResponse,
} from '@/services/types/course/course';
import type { AccountResponse } from '@/services/types/user';
import type { CertificateTypeResponse } from '@/services/types/cetificate/certificateType';

const { Paragraph } = Typography;

const DAY_LABELS = [
  { value: 2, label: 'T2' },
  { value: 3, label: 'T3' },
  { value: 4, label: 'T4' },
  { value: 5, label: 'T5' },
  { value: 6, label: 'T6' },
  { value: 7, label: 'T7' },
  { value: 8, label: 'CN' },
];

const dayLabel = (v: number) =>
  DAY_LABELS.find((x) => x.value === v)?.label || String(v);

const formatDaysShort = (days?: number[] | null) =>
  days && days.length > 0
    ? [...days].sort((a, b) => a - b).map(dayLabel).join('-')
    : '—';

/**
 * Tính ngày kết thúc dự kiến từ ngày bắt đầu + lịch học trong tuần + tổng số buổi.
 * Trả về chuỗi "YYYY-MM-DD" hoặc null nếu thiếu dữ liệu.
 */
function computeSuggestedEndDate(
  startDate: string | null | undefined,
  scheduleDays: number[] | null | undefined,
  totalSessions: number | null | undefined,
): string | null {
  if (!startDate || !scheduleDays || scheduleDays.length === 0) return null;
  if (!totalSessions || totalSessions <= 0) return null;

  const allowedDays = new Set<number>(
    scheduleDays.map((d) => (d === 8 ? 0 : d - 1)),
  );

  let cursor = dayjs(startDate);
  let count = 0;
  const maxIter = 366 * 5;

  for (let i = 0; i < maxIter; i++) {
    if (allowedDays.has(cursor.day())) {
      count++;
      if (count === totalSessions) {
        return cursor.format('YYYY-MM-DD');
      }
    }
    cursor = cursor.add(1, 'day');
  }
  return null;
}

/** Tìm mã template khớp với cấu hình hiện tại của course (nếu có) */
function findMatchingTemplate(
  scheduleDays?: number[] | null,
  sessionStartTime?: string | null,
  sessionEndTime?: string | null,
): ScheduleTemplateCode | null {
  if (!scheduleDays || scheduleDays.length === 0) return null;
  if (!sessionStartTime || !sessionEndTime) return null;

  const curDays = [...scheduleDays].sort((a, b) => a - b).join(',');
  const curStart = sessionStartTime.slice(0, 5);
  const curEnd = sessionEndTime.slice(0, 5);

  for (const [code, tpl] of Object.entries(SCHEDULE_TEMPLATES)) {
    const tplDays = [...tpl.days].sort((a, b) => a - b).join(',');
    if (tplDays === curDays && tpl.start === curStart && tpl.end === curEnd) {
      return code as ScheduleTemplateCode;
    }
  }
  return null;
}

interface Props {
  course: CourseDetailResponse;
  onRefresh: () => void;
  readOnly?: boolean;
}

// ══════════════════════════════════════════════════════════
// SAAS UI PRIMITIVES & INLINE EDITORS
// ══════════════════════════════════════════════════════════

const SectionCard = ({
  icon,
  title,
  subtitle,
  extra,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <section className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/50 px-5 py-3.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-100/80 text-[15px]">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="m-0 text-[14.5px] font-semibold text-slate-900 leading-snug">
            {title}
          </h3>
          {subtitle && (
            <p className="m-0 text-[12px] text-slate-500 leading-tight mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {extra && <div className="flex items-center gap-2 flex-wrap">{extra}</div>}
    </div>
    <div className="p-5">{children}</div>
  </section>
);

const SubSectionLabel = ({
  icon,
  title,
  extra,
}: {
  icon?: React.ReactNode;
  title: string;
  extra?: React.ReactNode;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
    <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-slate-400">
      {icon && <span className="text-slate-400 text-[13px]">{icon}</span>}
      <span>{title}</span>
    </div>
    {extra}
  </div>
);

const FieldWrapper = ({
  label,
  hint,
  children,
  disabled,
  className = '',
  contentClassName = '',
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  disabled: boolean;
  className?: string;
  contentClassName?: string;
}) => (
  <div className={`flex flex-col w-full min-w-0 ${className}`}>
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <span
        className="text-[12px] font-medium text-slate-500 truncate"
        title={label}
      >
        {label}
      </span>
      {hint}
    </div>
    <div
      className={`min-h-[38px] flex items-center rounded-lg border px-3 py-1.5 transition-all duration-150 w-full min-w-0 ${
        disabled
          ? 'border-slate-200/70 bg-slate-50/70 text-slate-600'
          : 'border-slate-200/90 bg-slate-50/35 hover:bg-white hover:border-slate-300 focus-within:bg-white focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10'
      } ${contentClassName}`}
    >
      <div className="w-full min-w-0">{children}</div>
    </div>
  </div>
);

const DateInline = ({
  value,
  suggestedValue,
  disabled,
  onSave,
}: {
  value?: string | null;
  suggestedValue?: string | null;
  disabled: boolean;
  onSave: (v: string) => Promise<void>;
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Dayjs | null>(
    value ? dayjs(value) : suggestedValue ? dayjs(suggestedValue) : null,
  );

  useEffect(() => {
    if (open) {
      setDraft(
        value ? dayjs(value) : suggestedValue ? dayjs(suggestedValue) : null,
      );
    }
  }, [open, value, suggestedValue]);

  if (disabled) {
    return value ? (
      <span className="truncate font-medium text-[13.5px] text-slate-700">
        {dayjs(value).format('DD/MM/YYYY')}
      </span>
    ) : suggestedValue ? (
      <span className="truncate font-medium text-[13.5px] text-blue-600">
        {dayjs(suggestedValue).format('DD/MM/YYYY')} (đề xuất)
      </span>
    ) : (
      <span className="truncate text-slate-400 italic font-normal text-[13px]">
        Chưa cấu hình
      </span>
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomLeft"
      content={
        <Space direction="vertical" size={8} style={{ width: 236 }}>
          <DatePicker
            value={draft}
            onChange={setDraft}
            format="DD/MM/YYYY"
            style={{ width: '100%' }}
          />

          {suggestedValue && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-blue-200/80 bg-blue-50/80 px-2.5 py-1.5 text-[12px] text-blue-700">
              <span>
                Đề xuất:{' '}
                <b className="text-blue-800">
                  {dayjs(suggestedValue).format('DD/MM/YYYY')}
                </b>
              </span>
              <Button
                size="small"
                type="link"
                className="!px-1 !h-auto !text-[12px] !font-semibold"
                onClick={async () => {
                  await onSave(suggestedValue);
                  setOpen(false);
                }}
              >
                Áp dụng
              </Button>
            </div>
          )}

          <div className="flex justify-end gap-1.5 pt-0.5">
            <Button size="small" onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button
              size="small"
              type="primary"
              onClick={async () => {
                if (draft) {
                  await onSave(draft.format('YYYY-MM-DD'));
                  setOpen(false);
                }
              }}
            >
              Lưu
            </Button>
          </div>
        </Space>
      }
    >
      <div className="w-full flex items-center justify-between text-[13.5px] gap-1.5 min-w-0 cursor-pointer group">
        {value ? (
          <span className="truncate font-medium text-slate-800">
            {dayjs(value).format('DD/MM/YYYY')}
          </span>
        ) : suggestedValue ? (
          <span className="flex items-center gap-1.5 truncate">
            <span className="truncate font-medium text-blue-600">
              {dayjs(suggestedValue).format('DD/MM/YYYY')}
            </span>
            <span className="shrink-0 rounded bg-blue-50 border border-blue-200/80 px-1.5 py-0.2 text-[10.5px] font-semibold text-blue-600">
              Đề xuất
            </span>
          </span>
        ) : (
          <span className="truncate text-slate-400 italic font-normal text-[13px]">
            Chưa cấu hình
          </span>
        )}
        <EditOutlined className="text-slate-300 group-hover:text-blue-500 text-[12px] shrink-0 transition-colors" />
      </div>
    </Popover>
  );
};

const TimeInline = ({
  value,
  disabled,
  onSave,
}: {
  value?: string | null;
  disabled: boolean;
  onSave: (v: string) => Promise<void>;
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Dayjs | null>(
    value ? dayjs(value, ['HH:mm:ss', 'HH:mm']) : null,
  );

  useEffect(() => {
    if (open) setDraft(value ? dayjs(value, ['HH:mm:ss', 'HH:mm']) : null);
  }, [open, value]);

  if (disabled) {
    return value ? (
      <span className="truncate font-medium text-[13.5px] text-slate-700 font-mono">
        {value.slice(0, 5)}
      </span>
    ) : (
      <span className="truncate text-slate-400 italic font-normal text-[13px]">
        Chưa cấu hình
      </span>
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomLeft"
      content={
        <Space direction="vertical" size={8}>
          <TimePicker
            value={draft}
            onChange={setDraft}
            format="HH:mm"
            minuteStep={5}
            style={{ width: 164 }}
          />
          <div className="flex justify-end gap-1.5">
            <Button size="small" onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button
              size="small"
              type="primary"
              onClick={async () => {
                if (draft) {
                  await onSave(draft.format('HH:mm:ss'));
                  setOpen(false);
                }
              }}
            >
              Lưu
            </Button>
          </div>
        </Space>
      }
    >
      <div className="w-full flex items-center justify-between text-[13.5px] gap-1.5 min-w-0 cursor-pointer group">
        {value ? (
          <span className="truncate font-medium text-slate-800 font-mono">
            {value.slice(0, 5)}
          </span>
        ) : (
          <span className="truncate text-slate-400 italic font-normal text-[13px]">
            Chưa cấu hình
          </span>
        )}
        <EditOutlined className="text-slate-300 group-hover:text-blue-500 text-[12px] shrink-0 transition-colors" />
      </div>
    </Popover>
  );
};

const ScheduleDaysInline = ({
  value,
  disabled,
  onSave,
}: {
  value?: number[];
  disabled: boolean;
  onSave: (v: number[]) => Promise<void>;
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<number[]>(value || []);

  useEffect(() => {
    if (open) setDraft(value || []);
  }, [open, value]);

  const renderTags = () => (
    <div className="flex flex-wrap gap-1.5 min-w-0">
      {value && value.length > 0 ? (
        [...value]
          .sort((a, b) => a - b)
          .map((d) => (
            <span
              key={d}
              className="inline-flex items-center rounded-md border border-blue-200/80 bg-blue-50/90 px-2 py-0.5 text-[12px] font-semibold text-blue-700"
            >
              {dayLabel(d)}
            </span>
          ))
      ) : (
        <span className="text-slate-400 italic font-normal text-[13px]">
          Chưa cấu hình lịch trong tuần
        </span>
      )}
    </div>
  );

  if (disabled) return renderTags();

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomLeft"
      content={
        <div style={{ width: 224 }}>
          <Checkbox.Group
            value={draft}
            onChange={(v) => setDraft(v as number[])}
            style={{ width: '100%' }}
          >
            <div className="grid grid-cols-4 gap-2">
              {DAY_LABELS.map((d) => (
                <Checkbox key={d.value} value={d.value}>
                  {d.label}
                </Checkbox>
              ))}
            </div>
          </Checkbox.Group>
          <div className="flex justify-end gap-1.5 mt-3 pt-2 border-t border-slate-100">
            <Button size="small" onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button
              size="small"
              type="primary"
              onClick={async () => {
                if (draft.length > 0) {
                  await onSave([...draft].sort((a, b) => a - b));
                  setOpen(false);
                } else {
                  toast.error('Chọn ít nhất 1 ngày');
                }
              }}
            >
              Lưu
            </Button>
          </div>
        </div>
      }
    >
      <div className="w-full flex items-center justify-between gap-2 min-w-0 cursor-pointer group">
        {renderTags()}
        <EditOutlined className="text-slate-300 group-hover:text-blue-500 text-[12px] shrink-0 transition-colors" />
      </div>
    </Popover>
  );
};

const CertificateTypeInline = ({
  value,
  options,
  resolvedDisplay,
  disabled,
  onSave,
}: {
  value?: number | null;
  options: { value: number; label: string }[];
  resolvedDisplay: { code?: string; name?: string } | null;
  disabled: boolean;
  onSave: (v: number | null) => Promise<void>;
}) => {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const renderDisplay = () =>
    resolvedDisplay ? (
      <div className="flex items-center gap-2 min-w-0">
        {resolvedDisplay.code && (
          <Tag
            color="blue"
            className="!m-0 font-mono !text-[11.5px] shrink-0"
          >
            {resolvedDisplay.code}
          </Tag>
        )}
        <span className="truncate text-[13.5px] font-medium text-slate-800">
          {resolvedDisplay.name}
        </span>
      </div>
    ) : (
      <span className="truncate block text-[13px] italic font-normal text-slate-400">
        Chưa gắn loại chứng chỉ
      </span>
    );

  if (disabled) return renderDisplay();

  if (editing) {
    return (
      <Select
        autoFocus
        defaultOpen
        allowClear
        showSearch
        optionFilterProp="label"
        size="small"
        className="w-full"
        placeholder="Chọn loại chứng chỉ..."
        value={value ?? undefined}
        options={options}
        loading={saving}
        disabled={saving}
        onBlur={() => setEditing(false)}
        onChange={async (val) => {
          setSaving(true);
          try {
            await onSave(val ?? null);
            setEditing(false);
          } finally {
            setSaving(false);
          }
        }}
      />
    );
  }

  return (
    <div
      onClick={() => setEditing(true)}
      className="w-full flex items-center justify-between gap-1.5 min-w-0 cursor-pointer group"
    >
      <div className="min-w-0 flex-1">{renderDisplay()}</div>
      <EditOutlined className="text-slate-300 group-hover:text-blue-500 text-[12px] shrink-0 transition-colors" />
    </div>
  );
};

const OutcomesListEditor = ({
  value = [],
  onChange,
  disabled = false,
}: {
  value?: string[];
  onChange: (outcomes: string[]) => void;
  disabled?: boolean;
}) => {
  const [items, setItems] = useState<string[]>(value || []);

  useEffect(() => {
    setItems(value || []);
  }, [value]);

  const handleItemChange = (index: number, newVal: string) => {
    const updated = [...items];
    updated[index] = newVal;
    setItems(updated);
  };

  const handleCommit = () => {
    const cleaned = items.map((s) => s.trim()).filter(Boolean);
    if (JSON.stringify(cleaned) !== JSON.stringify(value || [])) {
      onChange(cleaned);
    }
  };

  return (
    <div className="flex flex-col gap-2 w-full min-w-0">
      {items.length === 0 && disabled && (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 py-6 text-center text-[13px] italic text-slate-400">
          Chưa cấu hình kết quả đầu ra
        </div>
      )}
      {items.map((item, index) => (
        <div
          key={index}
          className="group flex items-center gap-2 w-full min-w-0 rounded-lg bg-white border border-slate-200/90 px-2.5 py-1.5 hover:border-blue-300 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10 transition-all"
        >
          <CheckCircleOutlined className="text-emerald-500 shrink-0 text-[14px]" />
          <Input
            variant="borderless"
            value={item}
            disabled={disabled}
            placeholder={`Mục tiêu đầu ra #${index + 1}...`}
            onChange={(e) => handleItemChange(index, e.target.value)}
            onBlur={handleCommit}
            onPressEnter={(e) => (e.target as HTMLInputElement).blur()}
            className="flex-1 !px-1 text-[13.5px] font-medium text-slate-700"
          />
          {!disabled && (
            <Button
              type="text"
              danger
              size="small"
              icon={<DeleteOutlined />}
              onClick={() => {
                const updated = items.filter((_, i) => i !== index);
                setItems(updated);
                onChange(updated.map((s) => s.trim()).filter(Boolean));
              }}
              className="shrink-0 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
            />
          )}
        </div>
      ))}
      {!disabled && (
        <Button
          type="dashed"
          block
          icon={<PlusOutlined />}
          onClick={() => setItems([...items, ''])}
          className="mt-1 !h-9 !text-[13px] font-medium !text-slate-600 hover:!text-blue-600 hover:!border-blue-400 !rounded-lg !bg-white"
        >
          Thêm kết quả đầu ra
        </Button>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════
const CourseGeneralInfoTab = ({
  course,
  onRefresh,
  readOnly = false,
}: Props) => {
  const [savingField, setSavingField] = useState<string | null>(null);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [certTypes, setCertTypes] = useState<CertificateTypeResponse[]>([]);
  const [currentCertType, setCurrentCertType] =
    useState<CertificateTypeResponse | null>(null);
  const [instructors, setInstructors] = useState<AccountResponse[]>([]);
  const [rooms, setRooms] = useState<RoomResponse[]>([]);
  const [previewVisible, setPreviewVisible] = useState(false);

  const isOffline = course.courseType === 'OFFLINE';
  const isLocked = Boolean(
    readOnly ||
      ['ONGOING', 'FINISHED', 'CANCELLED', 'ARCHIVED'].includes(course.status),
  );

  // Tính ngày kết thúc đề xuất ngay khi có đủ dữ liệu
  const suggestedEndDate = useMemo(
    () =>
      computeSuggestedEndDate(
        course.startDate,
        course.scheduleDays,
        course.totalSessionsExpected,
      ),
    [course.startDate, course.scheduleDays, course.totalSessionsExpected],
  );

  const allowedRoomIds = (
    course as CourseDetailResponse & { allowedRoomIds?: number[] }
  ).allowedRoomIds;

  // Đủ dữ liệu để BE kiểm tra xung đột lịch
  const hasFullSchedule = Boolean(
    course.startDate &&
      course.endDate &&
      course.scheduleDays &&
      course.scheduleDays.length > 0 &&
      course.sessionStartTime &&
      course.sessionEndTime &&
      (course.teacherId ||
        course.roomId ||
        (allowedRoomIds && allowedRoomIds.length > 0)),
  );

  // Key để refetch cảnh báo xung đột mỗi khi các field lịch/GV/phòng thay đổi
  const scheduleKey = useMemo(
    () =>
      [
        course.startDate,
        course.endDate,
        course.scheduleDays?.join(','),
        course.sessionStartTime,
        course.sessionEndTime,
        course.teacherId,
        course.roomId,
        allowedRoomIds?.join(','),
      ]
        .map((v) => (v == null ? '' : String(v)))
        .join('|'),
    [
      course.startDate,
      course.endDate,
      course.scheduleDays,
      course.sessionStartTime,
      course.sessionEndTime,
      course.teacherId,
      course.roomId,
      allowedRoomIds,
    ],
  );

  // Template hiện tại khớp với course (nếu có)
  const matchedTemplateCode = useMemo(
    () =>
      findMatchingTemplate(
        course.scheduleDays,
        course.sessionStartTime,
        course.sessionEndTime,
      ),
    [course.scheduleDays, course.sessionStartTime, course.sessionEndTime],
  );

  const templateOptions = useMemo(
    () =>
      (
        Object.entries(SCHEDULE_TEMPLATES) as [
          ScheduleTemplateCode,
          (typeof SCHEDULE_TEMPLATES)[ScheduleTemplateCode],
        ][]
      ).map(([code, tpl]) => ({
        value: code,
        label: `${tpl.label} • ${formatDaysShort(tpl.days as unknown as number[])} • ${tpl.start}–${tpl.end}`,
      })),
    [],
  );

  // Tính % giảm giá nếu giá gốc > giá bán
  const discountPercent = useMemo(() => {
    if (
      course.isFree ||
      course.price == null ||
      course.oldPrice == null ||
      course.oldPrice <= 0 ||
      course.oldPrice <= course.price
    ) {
      return null;
    }
    return Math.round(((course.oldPrice - course.price) / course.oldPrice) * 100);
  }, [course.isFree, course.price, course.oldPrice]);

  useEffect(() => {
    categoryApi
      .list({ page: 0, size: 9999, sortBy: 'name', sortDir: 'asc' })
      .then((res) => setCategories(res.content || []))
      .catch(() => {});

    certificateTypeApi
      .getAll()
      .then((res: unknown) => {
        const raw = res as
          | CertificateTypeResponse[]
          | {
              content?: CertificateTypeResponse[];
              data?:
                | CertificateTypeResponse[]
                | { content?: CertificateTypeResponse[] };
              items?: CertificateTypeResponse[];
            };
        const list = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.content)
            ? raw.content
            : Array.isArray(raw?.data)
              ? raw.data
              : Array.isArray(
                    (raw?.data as { content?: CertificateTypeResponse[] })
                      ?.content,
                  )
                ? (raw.data as { content: CertificateTypeResponse[] }).content
                : Array.isArray(raw?.items)
                  ? raw.items
                  : [];
        setCertTypes(list);
      })
      .catch(() => {});

    if (isOffline) {
      adminUserApi
        .search({
          roleCode: 'INSTRUCTOR',
          isActive: true,
          page: 0,
          size: 200,
        })
        .then((res) => setInstructors(res.content || []))
        .catch(() => {});

      roomApi
        .listActive()
        .then((res: unknown) => {
          console.log('[roomApi.listActive] res =', res);
          const raw = res as
            | RoomResponse[]
            | {
                content?: RoomResponse[];
                data?: RoomResponse[] | { content?: RoomResponse[] };
                items?: RoomResponse[];
              };
          const list = Array.isArray(raw)
            ? raw
            : Array.isArray(raw?.content)
              ? raw.content
              : Array.isArray(raw?.data)
                ? raw.data
                : Array.isArray(
                      (raw?.data as { content?: RoomResponse[] })?.content,
                    )
                  ? (raw.data as { content: RoomResponse[] }).content
                  : Array.isArray(raw?.items)
                    ? raw.items
                    : [];
          setRooms(list);
        })
        .catch((err) => {
          console.error('[roomApi.listActive] error =', err);
          showError(err, 'Không tải được danh sách phòng học');
        });
    }
  }, [isOffline]);

  useEffect(() => {
    if (!course.certificateTypeId) {
      setCurrentCertType(null);
      return;
    }
    const found = certTypes.find(
      (c) => Number(c.id) === Number(course.certificateTypeId),
    );
    if (found) {
      setCurrentCertType(found);
      return;
    }
    if (course.certificateTypeCode && course.certificateTypeName) {
      return;
    }
    let cancelled = false;
    certificateTypeApi
      .getById(course.certificateTypeId)
      .then((detail) => {
        if (!cancelled) setCurrentCertType(detail);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    course.certificateTypeId,
    course.certificateTypeCode,
    course.certificateTypeName,
    certTypes,
  ]);

  const certTypeOptions = useMemo(() => {
    const map = new Map<number, { value: number; label: string }>();
    certTypes.forEach((ct) =>
      map.set(Number(ct.id), {
        value: Number(ct.id),
        label: `${ct.code} — ${ct.name}`,
      }),
    );
    if (currentCertType && !map.has(Number(currentCertType.id))) {
      map.set(Number(currentCertType.id), {
        value: Number(currentCertType.id),
        label: `${currentCertType.code} — ${currentCertType.name}`,
      });
    }
    if (
      course.certificateTypeId &&
      !map.has(Number(course.certificateTypeId)) &&
      (course.certificateTypeCode || course.certificateTypeName)
    ) {
      map.set(Number(course.certificateTypeId), {
        value: Number(course.certificateTypeId),
        label: [course.certificateTypeCode, course.certificateTypeName]
          .filter(Boolean)
          .join(' — '),
      });
    }
    return Array.from(map.values());
  }, [
    certTypes,
    currentCertType,
    course.certificateTypeId,
    course.certificateTypeCode,
    course.certificateTypeName,
  ]);

  const resolvedCertificateDisplay = useMemo(() => {
    const id = course.certificateTypeId;
    if (id === null || id === undefined) return null;

    const matched =
      certTypes.find((c) => Number(c.id) === Number(id)) ||
      (Number(currentCertType?.id) === Number(id) ? currentCertType : null);

    const code = matched?.code ?? course.certificateTypeCode ?? undefined;
    const name = matched?.name ?? course.certificateTypeName ?? undefined;

    if (!code && !name) {
      return { code: `#${id}`, name: 'Đang tải thông tin chứng chỉ...' };
    }
    return { code, name };
  }, [
    course.certificateTypeId,
    course.certificateTypeCode,
    course.certificateTypeName,
    certTypes,
    currentCertType,
  ]);

  const saveField = useCallback(
    async (field: string, value: unknown, isOfflineField = false) => {
      if (savingField) return;
      setSavingField(field);
      try {
        if (isOfflineField) {
          await courseApi.updateOfflineInfo(course.id, {
            [field]: value,
          } as CourseOfflineInfoRequest);
        } else {
          await courseApi.update(course.id, {
            [field]: value,
          } as CourseUpdateRequest);
        }
        toast.success('Đã cập nhật');
        onRefresh();
      } catch (err) {
        showError(err, 'Cập nhật thất bại');
        throw err;
      } finally {
        setSavingField(null);
      }
    },
    [course.id, savingField, onRefresh],
  );

  const saveStartDateAndSuggestEnd = useCallback(
    async (newStart: string) => {
      if (savingField) return;
      setSavingField('startDate');
      try {
        const suggested = computeSuggestedEndDate(
          newStart,
          course.scheduleDays,
          course.totalSessionsExpected,
        );

        if (suggested && suggested !== course.endDate) {
          await courseApi.updateOfflineInfo(course.id, {
            startDate: newStart,
            endDate: suggested,
          } as CourseOfflineInfoRequest);
          toast.success(
            `Đã cập nhật ngày bắt đầu & ngày kết thúc (${dayjs(
              suggested,
            ).format('DD/MM/YYYY')})`,
          );
        } else {
          await courseApi.updateOfflineInfo(course.id, {
            startDate: newStart,
          } as CourseOfflineInfoRequest);
          toast.success('Đã cập nhật ngày bắt đầu');
        }
        onRefresh();
      } catch (err) {
        showError(err, 'Cập nhật thất bại');
        throw err;
      } finally {
        setSavingField(null);
      }
    },
    [
      course.id,
      course.scheduleDays,
      course.totalSessionsExpected,
      course.endDate,
      savingField,
      onRefresh,
    ],
  );

  const saveScheduleFieldAndAutoEnd = useCallback(
    async (field: 'scheduleDays' | 'totalSessionsExpected', value: unknown) => {
      if (savingField) return;
      setSavingField(field);
      try {
        const nextDays =
          field === 'scheduleDays'
            ? (value as number[])
            : course.scheduleDays;
        const nextTotal =
          field === 'totalSessionsExpected'
            ? (value as number)
            : course.totalSessionsExpected;

        const suggested = computeSuggestedEndDate(
          course.startDate,
          nextDays,
          nextTotal,
        );

        const payload: CourseOfflineInfoRequest = {
          [field]: value,
        } as CourseOfflineInfoRequest;

        if (suggested && suggested !== course.endDate) {
          payload.endDate = suggested;
        }

        await courseApi.updateOfflineInfo(course.id, payload);

        if (suggested && suggested !== course.endDate) {
          toast.success(
            `Đã cập nhật. Ngày kết thúc đề xuất: ${dayjs(
              suggested,
            ).format('DD/MM/YYYY')}`,
          );
        } else {
          toast.success('Đã cập nhật');
        }
        onRefresh();
      } catch (err) {
        showError(err, 'Cập nhật thất bại');
        throw err;
      } finally {
        setSavingField(null);
      }
    },
    [
      course.id,
      course.startDate,
      course.scheduleDays,
      course.totalSessionsExpected,
      course.endDate,
      savingField,
      onRefresh,
    ],
  );

  const applyScheduleTemplate = useCallback(
    async (code: ScheduleTemplateCode | null | undefined) => {
      if (!code || savingField) return;
      const tpl = SCHEDULE_TEMPLATES[code];
      if (!tpl) return;

      setSavingField('scheduleTemplate');
      try {
        const nextDays = [...tpl.days].sort((a, b) => a - b) as number[];
        const nextStart = `${tpl.start}:00`;
        const nextEnd = `${tpl.end}:00`;

        const suggested = computeSuggestedEndDate(
          course.startDate,
          nextDays,
          course.totalSessionsExpected,
        );

        const payload: CourseOfflineInfoRequest = {
          scheduleDays: nextDays,
          sessionStartTime: nextStart,
          sessionEndTime: nextEnd,
        } as CourseOfflineInfoRequest;

        if (suggested && suggested !== course.endDate) {
          payload.endDate = suggested;
        }

        await courseApi.updateOfflineInfo(course.id, payload);

        toast.success(
          `Đã áp dụng khung giờ "${tpl.label}"` +
            (suggested && suggested !== course.endDate
              ? `. Ngày kết thúc đề xuất: ${dayjs(suggested).format('DD/MM/YYYY')}`
              : ''),
        );
        onRefresh();
      } catch (err) {
        showError(err, 'Áp dụng khung giờ thất bại');
        throw err;
      } finally {
        setSavingField(null);
      }
    },
    [
      course.id,
      course.startDate,
      course.totalSessionsExpected,
      course.endDate,
      savingField,
      onRefresh,
    ],
  );

  const handleThumbnailUpload = async (file: File) => {
    if (isLocked) return false;
    setUploadingThumbnail(true);
    try {
      const uploadRes = await fileApi.upload(file);
      const fileUrl = extractFileUrl(uploadRes);
      if (!fileUrl) {
        throw new Error('Không lấy được đường dẫn ảnh sau khi tải lên');
      }
      await saveField('thumbnailUrl', fileUrl);
    } catch (err) {
      showError(err, 'Tải ảnh thumbnail thất bại');
    } finally {
      setUploadingThumbnail(false);
    }
    return false;
  };

  return (
    <div className="space-y-5">
      {/* ═══════════ CARD 1: THÔNG TIN CƠ BẢN & HỌC PHÍ ═══════════ */}
      <SectionCard
        icon={<InfoCircleOutlined />}
        title="Thông tin cơ bản"
        subtitle="Nhận diện khóa học, phân loại danh mục, chứng chỉ và chính sách học phí"
        extra={
          <>
            {savingField && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-[11.5px] font-medium text-blue-600">
                <Spin size="small" /> Đang lưu...
              </span>
            )}
            <StatusTag status={course.status} />
            <StatusTag status={course.courseType} />
            {isLocked && (
              <Tooltip title="Khóa học đang ở trạng thái không cho phép chỉnh sửa thông tin cơ bản">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100/80 px-2.5 py-0.5 text-[11.5px] font-medium text-slate-600">
                  <LockOutlined className="text-[11px]" />
                  Chỉ xem
                </span>
              </Tooltip>
            )}
          </>
        }
      >
        <div className="flex flex-col md:flex-row gap-6">
          {/* Cột trái: Ảnh Thumbnail */}
          <div className="w-full md:w-[264px] shrink-0 flex flex-col">
            <span className="text-[12px] font-medium text-slate-500 mb-1.5">
              Ảnh đại diện (16:9)
            </span>
            <div className="w-full aspect-video rounded-xl overflow-hidden border border-slate-200/90 bg-slate-50/80 relative group flex items-center justify-center">
              {course.thumbnailUrl ? (
                <>
                  <img
                    src={course.thumbnailUrl}
                    alt="bg"
                    className="absolute inset-0 w-full h-full object-cover blur-md opacity-20 pointer-events-none"
                  />
                  <img
                    src={course.thumbnailUrl}
                    alt="Thumbnail"
                    className="absolute inset-0 w-full h-full object-contain p-1.5 z-10"
                  />
                  <div className="absolute inset-0 z-20 bg-slate-900/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-[1px]">
                    <Tooltip title="Xem ảnh đầy đủ">
                      <Button
                        type="primary"
                        shape="circle"
                        size="small"
                        icon={<EyeOutlined />}
                        onClick={() => setPreviewVisible(true)}
                      />
                    </Tooltip>
                  </div>
                  <div className="hidden">
                    <Image
                      preview={{
                        visible: previewVisible,
                        onVisibleChange: (vis) => setPreviewVisible(vis),
                      }}
                      src={course.thumbnailUrl}
                    />
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center p-4 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-2">
                    <PictureOutlined className="text-lg" />
                  </div>
                  <span className="text-[12.5px] font-medium text-slate-500">
                    Chưa có ảnh đại diện
                  </span>
                  <span className="text-[11px] text-slate-400 mt-0.5">
                    Khuyên dùng tỷ lệ 16:9
                  </span>
                </div>
              )}
            </div>

            {!isLocked && (
              <div className="flex items-center justify-between gap-2 mt-2.5">
                <Upload
                  showUploadList={false}
                  accept="image/*"
                  beforeUpload={handleThumbnailUpload}
                >
                  <Button
                    size="small"
                    icon={<UploadOutlined />}
                    loading={uploadingThumbnail}
                    className="!text-[12.5px] !font-medium !rounded-lg"
                  >
                    {course.thumbnailUrl ? 'Thay đổi ảnh' : 'Tải ảnh lên'}
                  </Button>
                </Upload>
                {course.thumbnailUrl && (
                  <Button
                    size="small"
                    danger
                    type="text"
                    icon={<DeleteOutlined />}
                    disabled={uploadingThumbnail}
                    onClick={() => void saveField('thumbnailUrl', null)}
                    className="!text-[12.5px] !font-medium !rounded-lg"
                  >
                    Xóa
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Cột phải: Tiêu đề, Danh mục, Chứng chỉ & Học phí */}
          <div className="flex-1 flex flex-col gap-4 min-w-0">
            <FieldWrapper label="Tiêu đề khóa học" disabled={isLocked}>
              <InlineDraftField
                value={course.title}
                onCommit={(v) => saveField('title', v)}
                disabled={isLocked || !!savingField}
                required
                formatDisplay={(v) =>
                  v ? (
                    <span className="text-[15.5px] sm:text-[16px] font-bold text-slate-900 break-words whitespace-pre-wrap">
                      {v as string}
                    </span>
                  ) : (
                    <span className="text-[14.5px] font-normal italic text-slate-400">
                      Chưa có tiêu đề
                    </span>
                  )
                }
              />
            </FieldWrapper>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FieldWrapper label="Danh mục khóa học" disabled={isLocked}>
                <InlineDraftField
                  type="select"
                  value={course.categoryId}
                  options={categories.map((c) => ({
                    label: c.name,
                    value: c.id,
                  }))}
                  onCommit={(v) => saveField('categoryId', v)}
                  disabled={isLocked || !!savingField}
                  allowClear
                  formatDisplay={(v) => {
                    const name =
                      categories.find((c) => c.id === v)?.name ||
                      course.categoryName;
                    return name ? (
                      <span className="truncate block text-[13.5px] font-medium text-slate-800">
                        {name}
                      </span>
                    ) : (
                      <span className="truncate block text-[13px] italic font-normal text-slate-400">
                        Chưa phân loại danh mục
                      </span>
                    );
                  }}
                />
              </FieldWrapper>

              <FieldWrapper label="Loại chứng chỉ cấp" disabled={isLocked}>
                <CertificateTypeInline
                  value={course.certificateTypeId}
                  options={certTypeOptions}
                  resolvedDisplay={resolvedCertificateDisplay}
                  disabled={isLocked || !!savingField}
                  onSave={(v) => saveField('certificateTypeId', v)}
                />
              </FieldWrapper>
            </div>

            {/* Chính sách học phí */}
            <FieldWrapper
              label="Chính sách học phí"
              hint={
                discountPercent !== null && (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.2 text-[11px] font-semibold text-emerald-700">
                    Giảm {discountPercent}%
                  </span>
                )
              }
              disabled={isLocked}
            >
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 w-full min-w-0">
                <div className="flex items-center gap-2 shrink-0">
                  <DollarOutlined className="text-slate-400 text-[13px]" />
                  <InlineDraftField
                    type="switch"
                    value={course.isFree}
                    onCommit={(v) => saveField('isFree', v)}
                    disabled={isLocked || !!savingField}
                    formatDisplay={(v) =>
                      v ? (
                        <Tag
                          color="green"
                          className="!m-0 !text-[12px] font-semibold"
                        >
                          Khóa học miễn phí
                        </Tag>
                      ) : (
                        <Tag
                          color="blue"
                          className="!m-0 !text-[12px] font-semibold"
                        >
                          Khóa học thu phí
                        </Tag>
                      )
                    }
                  />
                </div>

                {!course.isFree && (
                  <>
                    <div className="hidden sm:block h-4 w-[1px] bg-slate-200" />
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[12px] font-medium text-slate-500">
                          Giá bán:
                        </span>
                        <InlineDraftField
                          type="number"
                          value={course.price}
                          onCommit={(v) => saveField('price', v)}
                          disabled={isLocked || !!savingField}
                          formatDisplay={(v) =>
                            v !== null && v !== undefined ? (
                              <span className="text-blue-600 font-bold text-[14px] whitespace-nowrap">
                                <MoneyDisplay value={v as number} strong />
                              </span>
                            ) : (
                              <span className="text-slate-400 italic text-[13px]">
                                Chưa nhập
                              </span>
                            )
                          }
                          min={0}
                        />
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[12px] font-medium text-slate-500">
                          Giá niêm yết:
                        </span>
                        <InlineDraftField
                          type="number"
                          value={course.oldPrice}
                          onCommit={(v) => saveField('oldPrice', v)}
                          disabled={isLocked || !!savingField}
                          formatDisplay={(v) =>
                            v !== null && v !== undefined ? (
                              <span className="line-through text-slate-400 text-[13px] whitespace-nowrap">
                                <MoneyDisplay
                                  value={v as number}
                                  showFree={false}
                                />
                              </span>
                            ) : (
                              <span className="text-slate-400 italic text-[13px]">
                                Không có
                              </span>
                            )
                          }
                          min={0}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </FieldWrapper>
          </div>
        </div>
      </SectionCard>

      {/* ═══════════ CARD 2: VẬN HÀNH & LỊCH HỌC OFFLINE ═══════════ */}
      {isOffline && (
        <SectionCard
          icon={<TeamOutlined />}
          title="Vận hành & Lịch học Offline"
          subtitle="Phân công giảng viên, phòng học, định mức sĩ số và khung thời gian đào tạo"
          extra={
            <CourseScheduleConflictAlert
              courseId={course.id}
              enabled={isOffline}
              hasFullSchedule={hasFullSchedule}
              reloadKey={scheduleKey}
            />
          }
        >
          {/* Nhóm 2A: Giảng viên, Phòng học & Sĩ số */}
          <SubSectionLabel title="Nhân sự, Phòng học & Sĩ số" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <FieldWrapper label="Giảng viên chính" disabled={isLocked}>
              <InlineDraftField
                type="select"
                value={course.teacherId}
                options={instructors.map((a) => ({
                  value: a.accountId,
                  label: a.fullName || a.email,
                }))}
                onCommit={(v) => saveField('teacherId', v, true)}
                disabled={isLocked || !!savingField}
                allowClear
                formatDisplay={() =>
                  course.teacherName ? (
                    <span className="truncate block text-[13.5px] font-medium text-slate-800">
                      {course.teacherName}
                    </span>
                  ) : (
                    <span className="truncate block text-[13px] italic text-slate-400">
                      Chưa phân công
                    </span>
                  )
                }
              />
            </FieldWrapper>

            <FieldWrapper label="Phòng học cố định" disabled={isLocked}>
              <InlineDraftField
                type="select"
                value={course.roomId}
                options={rooms.map((r) => ({ value: r.id, label: r.name }))}
                onCommit={(v) => saveField('roomId', v, true)}
                disabled={isLocked || !!savingField}
                allowClear
                formatDisplay={() =>
                  course.roomName ? (
                    <span className="truncate block text-[13.5px] font-medium text-slate-800">
                      {course.roomName}
                    </span>
                  ) : (
                    <span className="truncate block text-[13px] italic text-slate-400">
                      Chưa xếp phòng
                    </span>
                  )
                }
              />
            </FieldWrapper>

            <FieldWrapper label="Sĩ số tối thiểu" disabled={isLocked}>
              <InlineDraftField
                type="number"
                value={course.minStudents}
                min={1}
                onCommit={(v) => saveField('minStudents', v, true)}
                disabled={isLocked || !!savingField}
                formatDisplay={(v) =>
                  v ? (
                    <span className="text-[13.5px] font-medium text-slate-800">
                      {v as number} học viên
                    </span>
                  ) : (
                    <span className="text-[13px] italic text-slate-400">
                      Chưa cấu hình
                    </span>
                  )
                }
              />
            </FieldWrapper>

            <FieldWrapper label="Sĩ số tối đa" disabled={isLocked}>
              <InlineDraftField
                type="number"
                value={course.maxStudents}
                min={1}
                onCommit={(v) => saveField('maxStudents', v, true)}
                disabled={isLocked || !!savingField}
                formatDisplay={(v) =>
                  v ? (
                    <span className="text-[13.5px] font-medium text-slate-800">
                      {v as number} học viên
                    </span>
                  ) : (
                    <span className="text-[13px] italic text-slate-400">
                      Chưa cấu hình
                    </span>
                  )
                }
              />
            </FieldWrapper>
          </div>

          <div className="my-5 border-t border-slate-100" />

          {/* Nhóm 2B: Lịch trình & Khung giờ */}
          <SubSectionLabel
            icon={<CalendarOutlined />}
            title="Lịch trình & Khung giờ học"
            extra={
              !isLocked && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <span className="text-[12px] text-slate-500 hidden md:inline shrink-0">
                    <ClockCircleOutlined className="mr-1 text-blue-600" />
                    Mẫu nhanh:
                  </span>
                  <Select<ScheduleTemplateCode>
                    size="small"
                    className="w-full sm:w-[320px]"
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="Chọn khung giờ định sẵn..."
                    value={matchedTemplateCode ?? undefined}
                    options={templateOptions}
                    disabled={isLocked || !!savingField}
                    loading={savingField === 'scheduleTemplate'}
                    onChange={(code) => {
                      if (code) {
                        void applyScheduleTemplate(code);
                      }
                    }}
                  />
                </div>
              )
            }
          />

          {matchedTemplateCode && (
            <div className="mb-3.5 inline-flex items-center gap-2 rounded-lg border border-blue-200/80 bg-blue-50/60 px-3 py-1.5 text-[12px] text-blue-700">
              <ClockCircleOutlined />
              <span>
                Đang áp dụng mẫu{' '}
                <b>{SCHEDULE_TEMPLATES[matchedTemplateCode].label}</b> (
                {formatDaysShort(
                  SCHEDULE_TEMPLATES[matchedTemplateCode]
                    .days as unknown as number[],
                )}{' '}
                · {SCHEDULE_TEMPLATES[matchedTemplateCode].start}–
                {SCHEDULE_TEMPLATES[matchedTemplateCode].end})
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <FieldWrapper label="Ngày bắt đầu" disabled={isLocked}>
              <DateInline
                value={course.startDate}
                disabled={isLocked}
                onSave={saveStartDateAndSuggestEnd}
              />
            </FieldWrapper>

            <FieldWrapper label="Ngày kết thúc" disabled={isLocked}>
              <DateInline
                value={course.endDate}
                suggestedValue={suggestedEndDate}
                disabled={isLocked}
                onSave={(v) => saveField('endDate', v, true)}
              />
            </FieldWrapper>

            <FieldWrapper label="Giờ bắt đầu" disabled={isLocked}>
              <TimeInline
                value={course.sessionStartTime}
                disabled={isLocked}
                onSave={(v) => saveField('sessionStartTime', v, true)}
              />
            </FieldWrapper>

            <FieldWrapper label="Giờ kết thúc" disabled={isLocked}>
              <TimeInline
                value={course.sessionEndTime}
                disabled={isLocked}
                onSave={(v) => saveField('sessionEndTime', v, true)}
              />
            </FieldWrapper>

            <FieldWrapper
              label="Lịch học trong tuần"
              disabled={isLocked}
              className="sm:col-span-2 lg:col-span-3"
            >
              <ScheduleDaysInline
                value={course.scheduleDays}
                disabled={isLocked}
                onSave={(v) => saveScheduleFieldAndAutoEnd('scheduleDays', v)}
              />
            </FieldWrapper>

            <FieldWrapper
              label="Tổng số buổi dự kiến"
              disabled={isLocked}
              className="sm:col-span-2 lg:col-span-1"
            >
              <InlineDraftField
                type="number"
                value={course.totalSessionsExpected}
                min={0}
                onCommit={(v) =>
                  saveScheduleFieldAndAutoEnd('totalSessionsExpected', v)
                }
                disabled={isLocked || !!savingField}
                formatDisplay={(v) =>
                  v !== undefined && v !== null ? (
                    <span className="text-[13.5px] font-medium text-slate-800">
                      {v as number} buổi
                    </span>
                  ) : (
                    <span className="text-[13px] italic text-slate-400">
                      Chưa cấu hình
                    </span>
                  )
                }
              />
            </FieldWrapper>

            <FieldWrapper
              label="Tỉ lệ vắng tối đa (%)"
              disabled={isLocked}
              className="sm:col-span-2 lg:col-span-1"
            >
              <InlineDraftField
                type="number"
                value={course.maxAbsencePercent}
                min={0}
                max={100}
                onCommit={(v) => saveField('maxAbsencePercent', v)}
                disabled={isLocked || !!savingField}
                formatDisplay={(v) =>
                  v !== undefined && v !== null ? (
                    <span className="text-[13.5px] font-medium text-slate-700">
                      {v as number}%
                    </span>
                  ) : (
                    <span className="text-[13.5px] italic text-slate-400">
                      Mặc định hệ thống
                    </span>
                  )
                }
              />
            </FieldWrapper>
          </div>
        </SectionCard>
      )}

      {/* ═══════════ CARD 3: NỘI DUNG MÔ TẢ & KẾT QUẢ ĐẦU RA ═══════════ */}
      <SectionCard
        icon={<FileTextOutlined />}
        title="Nội dung mô tả & Kết quả đầu ra"
        subtitle="Giới thiệu tổng quan khóa học và danh sách năng lực học viên đạt được sau khóa"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 flex flex-col gap-4">
            <FieldWrapper label="Mô tả ngắn" disabled={isLocked}>
              <InlineDraftField
                type="textarea"
                rows={2}
                value={course.shortDescription}
                onCommit={(v) => saveField('shortDescription', v)}
                disabled={isLocked || !!savingField}
                formatDisplay={(v) =>
                  v ? (
                    <span className="text-[13.5px] text-slate-700 font-medium break-words whitespace-pre-wrap leading-relaxed">
                      {v as string}
                    </span>
                  ) : (
                    <span className="text-[13px] italic text-slate-400">
                      Chưa có mô tả ngắn
                    </span>
                  )
                }
              />
            </FieldWrapper>

            <FieldWrapper
              label="Mô tả đầy đủ"
              disabled={isLocked}
              className="flex-1"
              contentClassName="!items-start h-full py-2.5"
            >
              <InlineDraftField
                type="textarea"
                rows={6}
                value={course.description}
                onCommit={(v) => saveField('description', v)}
                disabled={isLocked || !!savingField}
                formatDisplay={(v) =>
                  v ? (
                    <Paragraph className="!text-[13.5px] text-slate-700 font-normal whitespace-pre-wrap !mb-0 leading-relaxed break-words w-full">
                      {v as string}
                    </Paragraph>
                  ) : (
                    <Paragraph className="!text-[13px] italic text-slate-400 whitespace-pre-wrap !mb-0 leading-relaxed break-words w-full">
                      Chưa có mô tả đầy đủ
                    </Paragraph>
                  )
                }
              />
            </FieldWrapper>
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <FieldWrapper
              label={`Kết quả đầu ra (${(course.outcomes ?? []).length})`}
              disabled={isLocked}
              className="h-full"
              contentClassName="!items-start h-full p-3 bg-slate-50/60"
            >
              <OutcomesListEditor
                value={course.outcomes}
                onChange={(newOutcomes) => saveField('outcomes', newOutcomes)}
                disabled={isLocked || !!savingField}
              />
            </FieldWrapper>
          </div>
        </div>
      </SectionCard>
    </div>
  );
};

export default CourseGeneralInfoTab;