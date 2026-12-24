import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Col,
  Empty,
  Progress,
  Row,
  Spin,
  Typography,
  Input,
  Pagination,
} from 'antd';
import { useNavigate } from 'react-router-dom';
import {
  SearchOutlined,
  PlayCircleOutlined,
  BookOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  UserOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';

import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import { courseApi } from '@/services/api/course';
import type { CourseDetailResponse, EnrolledCourseResponse } from '@/services/types/course';

const { Title, Text } = Typography;

type StatusPillStyle = {
  label: string;
  bg: string;
  text: string;
  border: string;
  accentGradient: string;
};

type CourseMetaInfo = Pick<
  CourseDetailResponse,
  | 'code'
  | 'teacherName'
  | 'courseType'
  | 'startDate'
  | 'endDate'
  | 'scheduleDays'
  | 'sessionStartTime'
  | 'sessionEndTime'
  | 'totalSessionsExpected'
> & {
  lessonsCount?: number;
  resourcesCount?: number;
  sessionsCount?: number;
};

type EnrolledCourseMeta = EnrolledCourseResponse &
  Partial<CourseMetaInfo> & {
    instructorName?: string | null;
    holdEndDate?: string | null;
    completedAt?: string | null;
    absences?: number | null;
    certificateScore?: number | null;
    scorePublished?: boolean;
  };

const DAY_LABELS: Record<number, string> = {
  0: 'CN',
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  7: 'CN',
};

const formatScheduleSummary = (course: Partial<CourseMetaInfo>) => {
  const days =
    Array.isArray(course.scheduleDays) && course.scheduleDays.length > 0
      ? course.scheduleDays.map((d) => DAY_LABELS[d] ?? `T${d}`).join(', ')
      : null;

  const startTime = course.sessionStartTime ? course.sessionStartTime.slice(0, 5) : null;
  const endTime = course.sessionEndTime ? course.sessionEndTime.slice(0, 5) : null;
  const timeRange = startTime && endTime ? `${startTime}–${endTime}` : startTime || endTime;

  if (days && timeRange) return `${days} · ${timeRange}`;
  return days || timeRange || null;
};

const formatDateRange = (startDate?: string | null, endDate?: string | null) => {
  const start = startDate ? dayjs(startDate).format('DD/MM/YYYY') : null;
  const end = endDate ? dayjs(endDate).format('DD/MM/YYYY') : null;
  if (start && end) return `${start} – ${end}`;
  if (start) return `Từ ${start}`;
  if (end) return `Đến ${end}`;
  return null;
};

const getEnrollmentStatusMeta = (status: string): StatusPillStyle => {
  switch (status) {
    case 'COMPLETED':
      return {
        label: 'Hoàn thành',
        bg: '#ecfdf5',
        text: '#047857',
        border: '#a7f3d0',
        accentGradient: 'linear-gradient(90deg, #10b981 0%, #34d399 100%)',
      };
    case 'ACTIVE':
      return {
        label: 'Đang học',
        bg: '#eff6ff',
        text: '#1d4ed8',
        border: '#bfdbfe',
        accentGradient: 'linear-gradient(90deg, #2563eb 0%, #38bdf8 100%)',
      };
    case 'PENDING':
      return {
        label: 'Chờ khai giảng',
        bg: '#fffbeb',
        text: '#b45309',
        border: '#fde68a',
        accentGradient: 'linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)',
      };
    case 'RESERVED':
      return {
        label: 'Bảo lưu',
        bg: '#f5f3ff',
        text: '#6d28d9',
        border: '#ddd6fe',
        accentGradient: 'linear-gradient(90deg, #7c3aed 0%, #a78bfa 100%)',
      };
    case 'TERMINATED':
      return {
        label: 'Chấm dứt ghi danh',
        bg: '#fef2f2',
        text: '#b91c1c',
        border: '#fecaca',
        accentGradient: 'linear-gradient(90deg, #ef4444 0%, #f87171 100%)',
      };
    default:
      return {
        label: status,
        bg: '#f8fafc',
        text: '#475569',
        border: '#e2e8f0',
        accentGradient: 'linear-gradient(90deg, #94a3b8 0%, #cbd5e1 100%)',
      };
  }
};

const StatusPill = ({ meta }: { meta: StatusPillStyle }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      padding: '2px 10px',
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      lineHeight: '18px',
      backgroundColor: meta.bg,
      color: meta.text,
      border: `1px solid ${meta.border}`,
      whiteSpace: 'nowrap',
    }}
  >
    {meta.label}
  </span>
);

const MyCoursesPage = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<EnrolledCourseMeta[]>([]);
  const [courseMetaMap, setCourseMetaMap] = useState<Record<number, CourseMetaInfo>>({});
  const fetchedCourseIdsRef = useRef<Set<number>>(new Set());

  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);

  useEffect(() => {
    setLoading(true);
    courseApi
      .getMyEnrolledCourses()
      .then((res) => {
        setItems((res as EnrolledCourseMeta[]) || []);
      })
      .catch((err) => {
        toast.error((err as { message?: string })?.message || 'Không thể tải danh sách khóa học');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // Lấy đầy đủ metadata khóa học như CourseLearnPage (có cache theo courseId)
  useEffect(() => {
    const courseIds = Array.from(
      new Set(items.map((item) => item.courseId).filter((id): id is number => Boolean(id)))
    );
    const missingIds = courseIds.filter((id) => !fetchedCourseIdsRef.current.has(id));
    if (missingIds.length === 0) return;

    missingIds.forEach((id) => fetchedCourseIdsRef.current.add(id));

    Promise.allSettled(
      missingIds.map(async (courseId) => {
        const detail = await courseApi.getById(courseId);
        return { courseId, detail };
      })
    ).then((results) => {
      setCourseMetaMap((prev) => {
        const next = { ...prev };
        for (const r of results) {
          if (r.status === 'fulfilled') {
            const { courseId, detail } = r.value;
            const activeSessionsCount = (detail.sessions || []).filter(
              (s) => s.status !== 'CANCELLED'
            ).length;
            const lessonsCount = (detail.resources || []).filter(
              (res) => res.resourceType === 'LESSON'
            ).length;

            next[courseId] = {
              code: detail.code,
              teacherName: detail.teacherName,
              courseType: detail.courseType,
              startDate: detail.startDate,
              endDate: detail.endDate,
              scheduleDays: detail.scheduleDays,
              sessionStartTime: detail.sessionStartTime,
              sessionEndTime: detail.sessionEndTime,
              totalSessionsExpected: detail.totalSessionsExpected,
              lessonsCount,
              resourcesCount: detail.resources?.length ?? 0,
              sessionsCount: activeSessionsCount,
            };
          }
        }
        return next;
      });
    });
  }, [items]);

  // 1. Lọc theo từ khóa (Client-side)
  const filteredItems = items.filter((p) => {
    const q = keyword.trim().toLowerCase();
    if (!q) return true;
    const meta = courseMetaMap[p.courseId];
    const instructor = (meta?.teacherName || p.teacherName || p.instructorName || '').toLowerCase();
    const code = (meta?.code || p.courseCode || '').toLowerCase();
    return (
      (p.courseTitle || '').toLowerCase().includes(q) ||
      instructor.includes(q) ||
      code.includes(q)
    );
  });

  // 2. Phân trang (Client-side)
  const startIndex = (page - 1) * pageSize;
  const paginatedItems = filteredItems.slice(startIndex, startIndex + pageSize);
  const total = filteredItems.length;

  return (
    <PageContainer>
      <PageHeader
        title="Khóa học của tôi"
        subtitle={`Bạn đã đăng ký ${items.length} khóa học`}
        extra={
          <Input
            placeholder="Tìm khóa học, mã hoặc giảng viên..."
            prefix={<SearchOutlined className="text-slate-400" />}
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(1);
            }}
            allowClear
            style={{ width: 290 }}
          />
        }
      />

      {loading ? (
        <div style={{ textAlign: 'center', padding: 64 }}>
          <Spin size="large" description="Đang tải khóa học..." />
        </div>
      ) : items.length === 0 ? (
        <Empty description="Bạn chưa đăng ký khóa học nào" style={{ marginTop: 64 }}>
          <Button type="primary" onClick={() => navigate('/courses')}>
            Khám phá khóa học ngay
          </Button>
        </Empty>
      ) : filteredItems.length === 0 ? (
        <Empty description="Không tìm thấy khóa học nào phù hợp" style={{ marginTop: 64 }} />
      ) : (
        <>
          <Row gutter={[18, 18]}>
            {paginatedItems.map((p) => {
              const percent = Math.round(p.progressPercentage || 0);
              const isDone = p.enrollmentStatus === 'COMPLETED' || percent === 100;
              const learnUrl = `/student/courses/${p.courseId}/learn`;
              const statusMeta = getEnrollmentStatusMeta(p.enrollmentStatus);

              const detailMeta = courseMetaMap[p.courseId];
              const mergedMeta: Partial<CourseMetaInfo> = {
                code: detailMeta?.code ?? p.courseCode ?? undefined,
                teacherName:
                  detailMeta?.teacherName ?? p.teacherName ?? p.instructorName ?? undefined,
                courseType: detailMeta?.courseType ?? p.courseType,
                startDate: detailMeta?.startDate ?? p.startDate,
                endDate: detailMeta?.endDate ?? p.endDate,
                scheduleDays: detailMeta?.scheduleDays ?? p.scheduleDays,
                sessionStartTime: detailMeta?.sessionStartTime ?? p.sessionStartTime,
                sessionEndTime: detailMeta?.sessionEndTime ?? p.sessionEndTime,
                totalSessionsExpected: detailMeta?.totalSessionsExpected,
                lessonsCount: detailMeta?.lessonsCount,
                resourcesCount: detailMeta?.resourcesCount,
                sessionsCount: detailMeta?.sessionsCount,
              };

              const courseCode = mergedMeta.code?.trim() || null;
              const instructorName = mergedMeta.teacherName?.trim() || null;
              const dateRange = formatDateRange(mergedMeta.startDate, mergedMeta.endDate);
              const scheduleSummary = formatScheduleSummary(mergedMeta);

              const holdExpired =
                p.enrollmentStatus === 'RESERVED' &&
                Boolean(p.holdEndDate) &&
                dayjs(p.holdEndDate).isBefore(dayjs(), 'day');

              return (
                <Col xs={24} sm={12} lg={8} key={p.enrollmentId}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(learnUrl)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(learnUrl);
                      }
                    }}
                    className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                  >
                    {/* Top accent gradient */}
                    <div
                      style={{
                        height: 4,
                        width: '100%',
                        background: isDone
                          ? 'linear-gradient(90deg, #10b981 0%, #34d399 100%)'
                          : statusMeta.accentGradient,
                      }}
                    />

                    {/* Card header with divider */}
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusPill meta={statusMeta} />
                        {mergedMeta.courseType && (
                          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {mergedMeta.courseType}
                          </span>
                        )}
                        {holdExpired && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '2px 9px',
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 600,
                              backgroundColor: '#fef2f2',
                              color: '#b91c1c',
                              border: '1px solid #fecaca',
                            }}
                          >
                            <WarningOutlined />
                            Quá hạn chuyển khóa
                          </span>
                        )}
                      </div>

                      <span
                        title={`Ngày đăng ký: ${dayjs(p.enrolledAt).format('DD/MM/YYYY HH:mm')}`}
                        className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-400"
                      >
                        <CalendarOutlined />
                        {dayjs(p.enrolledAt).format('DD/MM/YYYY')}
                      </span>
                    </div>

                    {/* Card body */}
                    <div className="flex flex-1 flex-col justify-between px-5 pt-4 pb-5">
                      <div>
                        {courseCode && (
                          <div className="mb-1 font-mono text-[11px] font-medium text-slate-400">
                            {courseCode}
                          </div>
                        )}

                        <Title
                          level={5}
                          ellipsis={{ rows: 2 }}
                          title={p.courseTitle}
                          className="!mb-3 !mt-0 min-h-[44px] !text-[15px] !font-semibold !text-slate-800 transition-colors group-hover:!text-blue-600"
                        >
                          {p.courseTitle || `Khóa học #${p.courseId}`}
                        </Title>

                        {/* Instructor, schedule & counts */}
                        <div className="mb-3.5 space-y-1.5 text-xs text-slate-600">
                          {instructorName && (
                            <div className="flex items-center gap-2">
                              <UserOutlined className="shrink-0 text-slate-400" />
                              <span className="truncate">
                                Giảng viên:{' '}
                                <span className="font-medium text-slate-800">{instructorName}</span>
                              </span>
                            </div>
                          )}

                          {dateRange && (
                            <div className="flex items-center gap-2">
                              <CalendarOutlined className="shrink-0 text-slate-400" />
                              <span className="truncate">Thời gian khóa: {dateRange}</span>
                            </div>
                          )}

                          {scheduleSummary && (
                            <div className="flex items-center gap-2">
                              <ClockCircleOutlined className="shrink-0 text-slate-400" />
                              <span className="truncate">Lịch học: {scheduleSummary}</span>
                            </div>
                          )}

                          {(mergedMeta.lessonsCount != null ||
                            mergedMeta.sessionsCount != null) && (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500">
                              {mergedMeta.lessonsCount != null && (
                                <span className="inline-flex items-center gap-1">
                                  <AppstoreOutlined className="text-slate-400" />
                                  {mergedMeta.lessonsCount} bài / {mergedMeta.resourcesCount ?? 0} mục
                                </span>
                              )}
                              {mergedMeta.courseType === 'OFFLINE' &&
                                mergedMeta.sessionsCount != null && (
                                  <span>
                                    · {mergedMeta.sessionsCount}
                                    {mergedMeta.totalSessionsExpected != null
                                      ? `/${mergedMeta.totalSessionsExpected}`
                                      : ''}{' '}
                                    buổi
                                  </span>
                                )}
                            </div>
                          )}

                          {p.completedAt && (
                            <div className="flex items-center gap-2 text-emerald-700">
                              <CheckCircleOutlined className="shrink-0" />
                              <span className="truncate">
                                Hoàn thành: {dayjs(p.completedAt).format('DD/MM/YYYY')}
                              </span>
                            </div>
                          )}

                          {p.enrollmentStatus === 'RESERVED' && p.holdEndDate && (
                            <div
                              className="flex items-center gap-2"
                              style={{ color: holdExpired ? '#b91c1c' : '#6d28d9' }}
                            >
                              <ClockCircleOutlined className="shrink-0" />
                              <span className="truncate">
                                Hạn bảo lưu: {dayjs(p.holdEndDate).format('DD/MM/YYYY HH:mm')}
                              </span>
                            </div>
                          )}

                          {p.scorePublished && p.certificateScore != null && (
                            <div className="text-slate-700">
                              Điểm chứng chỉ:{' '}
                              <span className="font-semibold">{p.certificateScore}</span>
                            </div>
                          )}
                        </div>

                        <div className="mb-5 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                          <div className="mb-1.5 flex items-center justify-between">
                            <Text type="secondary" className="text-xs">
                              Tiến độ hoàn thành
                            </Text>
                            <span
                              className="text-xs font-semibold"
                              style={{ color: isDone ? '#059669' : '#2563eb' }}
                            >
                              {percent}%
                            </span>
                          </div>
                          <Progress
                            percent={percent}
                            status={isDone ? 'success' : 'active'}
                            showInfo={false}
                            strokeColor={
                              isDone
                                ? '#10b981'
                                : { from: '#2563eb', to: '#38bdf8' }
                            }
                          />
                        </div>
                      </div>

                      {/* Footer action */}
                      <Button
                        type={isDone ? 'default' : 'primary'}
                        block
                        size="middle"
                        className="!h-9 !rounded-lg !font-medium"
                        icon={percent === 0 ? <BookOutlined /> : <PlayCircleOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(learnUrl);
                        }}
                      >
                        {percent === 0
                          ? 'Bắt đầu học'
                          : isDone
                            ? 'Xem lại bài học'
                            : 'Học tiếp'}
                      </Button>
                    </div>
                  </div>
                </Col>
              );
            })}
          </Row>

          {total > pageSize && (
            <div style={{ marginTop: 24, textAlign: 'right' }}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={total}
                onChange={(p, s) => {
                  setPage(p);
                  setPageSize(s);
                }}
                showSizeChanger
                showTotal={(t) => `Tổng ${t} khóa học`}
              />
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
};

export default MyCoursesPage;