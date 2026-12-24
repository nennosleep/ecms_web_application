// src/components/course/CourseScheduleConflictAlert.tsx
import { useEffect, useState } from 'react';
import { Popover, Spin, Table, Tag, Tooltip, Typography } from 'antd';
import {
  WarningOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
  ExclamationCircleOutlined,
  CalendarOutlined,
} from '@ant-design/icons';
import { courseApi } from '@/services/api/course/courseApi';
import {
  getConflictTypesLabel,
  formatScheduleDays,
} from '@/services/types/request/request';
import type {
  CourseConflictDetail,
  CourseConflictPreviewResponse,
} from '@/services/types/course/course';

interface Props {
  courseId: number;
  /** Chỉ hiện khi khóa học là OFFLINE (mặc định true) */
  enabled?: boolean;
  /** True nếu course đã đủ dữ liệu để check conflict */
  hasFullSchedule?: boolean;
  /** Chuỗi tổng hợp các field lịch — đổi là refetch */
  reloadKey?: string;
}

const CourseScheduleConflictAlert = ({
  courseId,
  enabled = true,
  hasFullSchedule = true,
  reloadKey,
}: Props) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CourseConflictPreviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !hasFullSchedule || !courseId) {
      setData(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);

    const timer = window.setTimeout(() => {
      courseApi
        .previewConflicts(courseId)
        .then((res) => {
          if (active) setData(res);
        })
        .catch((err: unknown) => {
          if (active) {
            const msg =
              (err as { response?: { data?: { message?: string } }; message?: string })
                ?.response?.data?.message ||
              (err as { message?: string })?.message ||
              'Không kiểm tra được xung đột lịch';
            setData(null);
            setError(msg);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 400);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [courseId, enabled, hasFullSchedule, reloadKey]);

  if (!enabled) return null;

  // 1. Chưa đủ dữ liệu để check
  if (!hasFullSchedule) {
    return (
      <Tooltip
        placement="topRight"
        title="Cần cấu hình ngày bắt đầu, ngày kết thúc, lịch học trong tuần, giờ học và giảng viên hoặc phòng học."
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/90 bg-indigo-50/75 px-3 py-1 text-[12px] font-medium text-indigo-700 cursor-help select-none">
          <CalendarOutlined className="text-[12.5px] shrink-0" />
          <span>Chưa đủ dữ liệu kiểm tra lịch</span>
          <InfoCircleOutlined className="text-[11.5px] opacity-75 shrink-0" />
        </span>
      </Tooltip>
    );
  }

  // 2. Đang kiểm tra
  if (loading) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50 px-3 py-1 text-[12px] font-medium text-slate-500 select-none">
        <Spin size="small" />
        <span>Đang kiểm tra lịch...</span>
      </span>
    );
  }

  // 3. Lỗi kết nối / chưa khớp endpoint
  if (error) {
    return (
      <Tooltip placement="topRight" title={error}>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/90 bg-indigo-50/75 px-3 py-1 text-[12px] font-medium text-indigo-700 cursor-help transition-colors hover:bg-indigo-100/70 select-none">
          <ExclamationCircleOutlined className="text-[12.5px] shrink-0" />
          <span>Không kiểm tra được xung đột lịch</span>
          <InfoCircleOutlined className="text-[11.5px] opacity-75 shrink-0" />
        </span>
      </Tooltip>
    );
  }

  if (!data) return null;

  // 4. Không có xung đột
  if (!data.hasConflicts) {
    return (
      <Tooltip
        placement="topRight"
        title="Không phát hiện trùng lịch giảng viên / phòng học với khóa khác"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50/80 px-3 py-1 text-[12px] font-medium text-emerald-700 select-none">
          <CheckCircleOutlined className="text-[12.5px] shrink-0" />
          <span>Lịch hợp lệ • Không trùng GV / phòng</span>
        </span>
      </Tooltip>
    );
  }

  // 5. Có xung đột -> Pill đỏ gọn + Popover bảng chi tiết
  const columns = [
    {
      title: 'Khóa học',
      dataIndex: 'conflictingCourseTitle',
      key: 'course',
      render: (v: string) => <Typography.Text strong>{v}</Typography.Text>,
    },
    {
      title: 'Loại',
      dataIndex: 'conflictTypes',
      key: 'types',
      render: (types: CourseConflictDetail['conflictTypes']) => (
        <>
          {types.map((tp) => (
            <Tag
              key={tp}
              color={tp === 'TEACHER' ? 'orange' : 'red'}
              style={{ marginRight: 4 }}
            >
              {getConflictTypesLabel([tp])}
            </Tag>
          ))}
        </>
      ),
    },
    {
      title: 'Giảng viên',
      dataIndex: 'conflictingTeacherName',
      key: 'teacher',
      render: (v?: string) => v || '—',
    },
    {
      title: 'Phòng',
      dataIndex: 'conflictingRoomName',
      key: 'room',
      render: (v?: string) => v || '—',
    },
    {
      title: 'Thời gian',
      key: 'schedule',
      render: (_: unknown, rec: CourseConflictDetail) => (
        <div style={{ fontSize: 12 }}>
          <div>{formatScheduleDays(rec.scheduleDays ?? undefined)}</div>
          <div style={{ color: '#8c8c8c' }}>
            {rec.sessionStartTime?.slice(0, 5) ?? '—'} -{' '}
            {rec.sessionEndTime?.slice(0, 5) ?? '—'}
          </div>
        </div>
      ),
    },
  ];

  return (
    <Popover
      trigger={['hover', 'click']}
      placement="bottomRight"
      content={
        <div className="w-[540px] max-w-[calc(100vw-32px)] space-y-2">
          <div className="flex items-center justify-between">
            <Typography.Text strong className="text-[13px] text-red-700">
              Phát hiện {data.conflictCount} khóa học trùng lịch
            </Typography.Text>
            <span className="text-[11.5px] text-slate-400">
              Điều chỉnh GV / phòng / giờ học trước khi xuất bản
            </span>
          </div>
          <Table
            size="small"
            rowKey="conflictingCourseId"
            columns={columns}
            dataSource={data.conflicts}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        </div>
      }
    >
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200/90 bg-red-50/85 px-3 py-1 text-[12px] font-medium text-red-700 cursor-pointer transition-colors hover:bg-red-100/75 select-none">
        <WarningOutlined className="text-[12.5px] shrink-0" />
        <span>Trùng lịch ({data.conflictCount} khóa học)</span>
        <InfoCircleOutlined className="text-[11.5px] opacity-80 shrink-0" />
      </span>
    </Popover>
  );
};

export default CourseScheduleConflictAlert;