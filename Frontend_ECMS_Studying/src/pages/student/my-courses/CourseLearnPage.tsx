// src/pages/student/CourseLearnPage.tsx
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  Modal,
  Popconfirm,
  Result,
  Row,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Alert,
  Space,
} from 'antd';
import {
  BookOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  InfoCircleOutlined,
  PlayCircleOutlined,
  TrophyOutlined,
  FilePdfOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';

import PageContainer from '@/components/common/PageContainer';
import PageLoading from '@/components/feedback/PageLoading';
import ErrorState from '@/components/feedback/ErrorState';
import PageHeader from '@/components/common/PageHeader';
import StatusTag from '@/components/common/StatusTag';
import CourseOverviewCard from '@/components/course/CourseOverviewCard';
import CourseResourceTree from '@/components/course/CourseResourceTree';

import { enrollmentApi } from '@/services/api/enrollment';
import { courseApi } from '@/services/api/course';
import { progressApi } from '@/services/api/course/progressApi';
import { requestApi } from '@/services/api/request';
import api from '@/services/api/axiosConfig';
import { API_ENDPOINT } from '@/constants/api-endpoint';
import type { CourseDetailResponse, CourseResourceResponse } from '@/services/types/course';
import type { ProgressResponse } from '@/services/types/course/progress';
import type {
  AttendanceRecordResponse,
  EnrollmentResponse,
} from '@/services/types/enrollment';

interface StudentIssuedDocument {
  id: number;
  documentKind: 'CERTIFICATE' | 'TRANSCRIPT';
  documentNo: string;
  courseId: number;
  courseTitle: string;
  certificateTypeName?: string | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
  status: 'ISSUED' | 'REVOKED';
  cefrLevel?: string | null;
  overallResult?: string | null;
  scores?: Record<string, number | string | null>;
}

const resolveCourseTab = (tab: string | null) =>
  tab === 'certificate' || tab === 'info' || tab === 'attendance' || tab === 'resources'
    ? tab
    : 'resources';

const CourseLearnPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const courseId = Number(id);
  const requestedTab = searchParams.get('tab');
  const requestedSessionId = Number(searchParams.get('sessionId'));
  const requestedDocumentId = Number(searchParams.get('documentId'));
  const requestedResubmitLeave = searchParams.get('resubmitLeave') === '1';
  const refreshToken = searchParams.get('_t');
  const [activeTab, setActiveTab] = useState(
    resolveCourseTab(requestedTab),
  );

  const [course, setCourse] = useState<CourseDetailResponse | null>(null);
  const [enrollment, setEnrollment] = useState<EnrollmentResponse | null>(null);
  const [courseProgress, setCourseProgress] = useState<ProgressResponse | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRecordResponse[]>([]);
  const [documents, setDocuments] = useState<StudentIssuedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [terminated, setTerminated] = useState(false);
  const [leaveTarget, setLeaveTarget] = useState<AttendanceRecordResponse | null>(null);
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);
  const [cancellingLeaveId, setCancellingLeaveId] = useState<number | null>(null);
  const [leaveForm] = Form.useForm();

  useEffect(() => {
    setActiveTab(resolveCourseTab(requestedTab));
  }, [courseId, requestedTab]);

  useEffect(() => {
    if (activeTab !== 'attendance' || !Number.isFinite(requestedSessionId) || requestedSessionId <= 0
      || !attendance.some((record) => record.sessionId === requestedSessionId)) return;
    const timer = window.setTimeout(() => {
      const row = document.querySelector(`[data-row-key="${requestedSessionId}"]`);
      row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [activeTab, attendance, requestedSessionId]);

  useEffect(() => {
    if (!requestedResubmitLeave || activeTab !== 'attendance'
      || !Number.isFinite(requestedSessionId) || requestedSessionId <= 0) return;
    const rejectedRequest = attendance.find((record) =>
      record.sessionId === requestedSessionId && record.leaveRequestStatus === 'REJECTED');
    if (!rejectedRequest) return;

    setLeaveTarget(rejectedRequest);
    leaveForm.resetFields();
    leaveForm.setFieldsValue({ reason: rejectedRequest.leaveRequestReason ?? '' });

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('resubmitLeave');
    setSearchParams(nextParams, { replace: true });
  }, [
    activeTab, attendance, leaveForm, requestedResubmitLeave,
    requestedSessionId, searchParams, setSearchParams,
  ]);

  useEffect(() => {
    if (activeTab !== 'certificate' || !Number.isFinite(requestedDocumentId) || requestedDocumentId <= 0) return;
    let active = true;
    void api.get<StudentIssuedDocument[]>(API_ENDPOINT.ISSUED_DOCUMENTS_MY)
      .then(({ data }) => {
        if (!active) return;
        const courseDocuments = data.filter((doc) =>
          doc.courseId === courseId && (doc.status === 'ISSUED' || doc.status === 'REVOKED'));
        setDocuments(courseDocuments);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('documentId');
        setSearchParams(nextParams, { replace: true });
      })
      .catch(() => {
        if (active) toast.error('Không tải được chứng chỉ mới nhất.');
      });
    return () => { active = false; };
  }, [activeTab, courseId, requestedDocumentId, searchParams, setSearchParams]);

  const handleTabChange = (key: string) => {
    setActiveTab(key);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', key);
    setSearchParams(nextParams, { replace: true });
  };

  useEffect(() => {
    if (!courseId || Number.isNaN(courseId)) {
      setError('ID khóa học không hợp lệ');
      setLoading(false);
      return;
    }

    setLoading(true);
    Promise.all([
      courseApi.getById(courseId),
      api.get<StudentIssuedDocument[]>(API_ENDPOINT.ISSUED_DOCUMENTS_MY).then(({ data }) => data).catch(() => []),
      enrollmentApi
        .myEnrollments({ courseId, page: 0, size: 10 })
        .catch(() => null),
      progressApi
        .getMyCourseProgress(courseId)
        .catch(() => null),
    ])
      .then(async ([courseData, issuedDocs, enrollments, progressData]) => {
        setCourse(courseData);
        setCourseProgress(progressData);
        setDocuments(issuedDocs.filter((doc) => doc.courseId === courseId && (doc.status === 'ISSUED' || doc.status === 'REVOKED')));
        const rows = enrollments?.content ?? [];
        const matchedEnrollment =
          rows.find((row) => row.courseId === courseId) ?? null;
        setEnrollment(matchedEnrollment);
        setTerminated(
          rows.length > 0 && rows.every((row) => row.status === 'TERMINATED'),
        );

        if (matchedEnrollment && courseData?.courseType === 'OFFLINE') {
          const att = await enrollmentApi
            .attendanceHistory(matchedEnrollment.enrollmentId)
            .catch(() => []);
          setAttendance(att || []);
        }
      })
      .catch((e) => {
        setError(e?.message || 'Lỗi khi tải dữ liệu khóa học');
        toast.error('Không thể tải khóa học');
      })
      .finally(() => setLoading(false));
  }, [courseId, refreshToken]);

  // Hàm điều hướng sang trang xem tài liệu
  const handleSelectResource = (resource: CourseResourceResponse) => {
    if (resource.resourceType === 'CHAPTER') return;
    navigate(`/student/courses/${courseId}/learn/${resource.id}`);
  };

  const downloadDocument = async (documentId: number) => {
    const document = documents.find((item) => item.id === documentId);
    if (!document || document.status !== 'ISSUED') return;

    try {
      const { data } = await api.get<Blob>(API_ENDPOINT.ISSUED_DOCUMENT_DOWNLOAD(documentId), { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      toast.error('Không thể tải chứng chỉ PDF');
    }
  };

  const submitLeaveRequest = async (values: { reason?: string }) => {
    if (!leaveTarget) return;
    const sessionLabel = leaveTarget.sessionTitle || `Buổi #${leaveTarget.sessionNumber ?? leaveTarget.sessionId}`;
    const reason = values.reason?.trim();
    setLeaveSubmitting(true);
    try {
      await requestApi.create({
        requestType: 'LEAVE_FEEDBACK',
        targetEntityId: leaveTarget.sessionId,
        title: `Xin nghỉ phép - ${sessionLabel}`,
        description: reason,
        payload: {
          sessionId: leaveTarget.sessionId,
          enrollmentId: leaveTarget.enrollmentId,
          sessionDate: leaveTarget.sessionDate,
          reason,
        },
      });
      toast.success('Đã gửi đơn xin nghỉ phép, chờ giảng viên phản hồi');
      setAttendance(await enrollmentApi.attendanceHistory(leaveTarget.enrollmentId));
      setLeaveTarget(null);
      leaveForm.resetFields();
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message
        || (err as { message?: string })?.message;
      toast.error(message || 'Gửi đơn xin nghỉ phép không thành công');
    } finally {
      setLeaveSubmitting(false);
    }
  };

  const cancelLeave = async (row: AttendanceRecordResponse) => {
    if (row.leaveRequestId == null) return;
    setCancellingLeaveId(row.leaveRequestId);
    try {
      await requestApi.cancel(row.leaveRequestId);
      toast.success('Đã thu hồi đơn xin nghỉ phép');
      setAttendance(await enrollmentApi.attendanceHistory(row.enrollmentId));
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message
        || (err as { message?: string })?.message;
      toast.error(message || 'Thu hồi đơn xin nghỉ không thành công');
    } finally {
      setCancellingLeaveId(null);
    }
  };

  const isOffline = course?.courseType === 'OFFLINE';
  const absenceThresholdReached = useMemo(() => {
    if (!course || !enrollment || course.courseType !== 'OFFLINE') return false;
    const completedSessionIds = new Set(
      (course.sessions || [])
        .filter((session) => session.status === 'COMPLETED'
          && Boolean(session.endTime)
          && dayjs(session.endTime).isBefore(dayjs()))
        .map((session) => session.id),
    );
    const applicableConductedAttendance = attendance.filter(
      (row) => completedSessionIds.has(row.sessionId),
    );
    if (applicableConductedAttendance.length === 0) return false;
    const absentCount = applicableConductedAttendance
      .filter((row) => row.status === 'ABSENT' || row.status === 'EXCUSED').length;
    const maxAbsencePercent = course.maxAbsencePercent ?? 20;
    return absentCount * 100 / applicableConductedAttendance.length
      >= maxAbsencePercent - 0.0001;
  }, [attendance, course, enrollment]);

  const activeSessions = useMemo(
    () =>
      (course?.sessions || []).filter((s) => s.status !== 'CANCELLED'),
    [course?.sessions],
  );

  const lessonsCount = useMemo(
    () =>
      (course?.resources || []).filter((r) => r.resourceType === 'LESSON')
        .length,
    [course?.resources],
  );

  if (loading) return <PageLoading tip="Đang tải khóa học..." />;

  if (error || !course) {
    return (
      <ErrorState
        title="Không thể tải khóa học"
        description={error || 'Không tìm thấy khóa học'}
      />
    );
  }

  if (terminated) {
    return (
      <Result
        status="warning"
        title="Quyền học đã kết thúc"
        subTitle="Bạn không còn quyền truy cập nội dung khóa học này. Lịch sử điểm danh và hóa đơn vẫn được lưu trong mục Khóa học của tôi."
        extra={
          <Button type="primary" onClick={() => navigate('/student/courses')}>
            Về khóa học của tôi
          </Button>
        }
      />
    );
  }

  const progressPercent = Math.round(
    Number(
      courseProgress?.progressPercentage
      ?? (enrollment as { progressPercentage?: number } | null)
        ?.progressPercentage
      ?? 0,
    ),
  );
  const isCompleted =
    courseProgress?.status === 'COMPLETED'
    || enrollment?.status === 'COMPLETED'
    || progressPercent === 100;

  const enrollmentStatusMeta: Record<
    EnrollmentResponse['status'],
    { label: string; color: string }
  > = {
    PENDING: { label: 'Chờ khai giảng', color: 'warning' },
    ACTIVE: { label: 'Đang học', color: 'processing' },
    COMPLETED: { label: 'Hoàn thành', color: 'success' },
    RESERVED: { label: 'Bảo lưu', color: 'purple' },
    TERMINATED: { label: 'Chấm dứt ghi danh', color: 'error' },
  };
  const completedStatusLabel = `Hoàn thành (${enrollment?.completionResult === 'PASSED'
    ? 'Đạt'
    : enrollment?.completionResult === 'FAILED'
      ? 'Không đạt'
      : 'Chưa có kết quả'})`;
  const enrollmentStatusLabel = enrollment?.status === 'COMPLETED'
    ? completedStatusLabel
    : enrollment?.status
      ? enrollmentStatusMeta[enrollment.status].label
      : 'Đã ghi danh';
  const enrollmentStatusColor = enrollment?.status === 'COMPLETED'
    && enrollment.completionResult === 'FAILED'
    ? 'error'
    : enrollment?.status
      ? enrollmentStatusMeta[enrollment.status].color
      : 'default';

  const statusHint = isCompleted
    ? {
      icon: <CheckCircleOutlined className="text-emerald-600" />,
      text: 'Đã hoàn thành khóa học • Có thể xem lại toàn bộ học liệu',
      tooltip: 'Bạn đã hoàn thành chương trình học của khóa này.',
      className: 'text-emerald-800 bg-emerald-50/90 border-emerald-200/80',
    }
    : enrollment?.status === 'ACTIVE'
      ? {
        icon: <PlayCircleOutlined className="text-blue-600" />,
        text: isOffline
          ? 'Đang theo học • Theo dõi học liệu & lịch buổi học bên dưới'
          : 'Đang theo học • Chọn bài giảng bên dưới để tiếp tục',
        tooltip: 'Tài khoản của bạn đã được kích hoạt đầy đủ quyền học tập.',
        className: 'text-slate-600 bg-slate-100/90 border-slate-200/80',
      }
      : enrollment?.status === 'PENDING'
        ? {
          icon: <ClockCircleOutlined className="text-amber-600" />,
          text: 'Chờ khai giảng',
          tooltip: 'Ghi danh đã được tạo. Khóa học sẽ chuyển sang trạng thái đang học khi đến ngày khai giảng.',
          className: 'text-amber-800 bg-amber-50/90 border-amber-200/80',
        }
        : enrollment?.status === 'RESERVED'
          ? {
            icon: <ClockCircleOutlined className="text-purple-600" />,
            text: 'Ghi danh bảo lưu',
            tooltip: 'Ghi danh của bạn đang được bảo lưu.',
            className: 'text-purple-800 bg-purple-50/90 border-purple-200/80',
          }
          : enrollment?.status === 'TERMINATED'
            ? {
              icon: <InfoCircleOutlined className="text-red-600" />,
              text: 'Ghi danh đã chấm dứt',
              tooltip: 'Ghi danh của bạn tại khóa học này đã chấm dứt.',
              className: 'text-red-800 bg-red-50/90 border-red-200/80',
            }
            : {
              icon: <ClockCircleOutlined className="text-amber-600" />,
              text: 'Ghi danh đang chờ xử lý',
              tooltip: 'Trạng thái ghi danh hiện tại chưa ở mức ACTIVE.',
              className: 'text-amber-800 bg-amber-50/90 border-amber-200/80',
            };

  const statItems = [
    {
      key: 'progress',
      label: 'Tiến độ học tập',
      icon: <TrophyOutlined />,
      iconClass: 'bg-blue-50 text-blue-600',
      value: <span>{progressPercent}%</span>,
    },
    {
      key: 'lessons',
      label: 'Bài học',
      icon: <BookOutlined />,
      iconClass: 'bg-violet-50 text-violet-600',
      value: (
        <>
          <span>{lessonsCount}</span>
          <span className="text-sm font-normal text-slate-400 ml-1">
            / {course.resources?.length || 0} mục
          </span>
        </>
      ),
    },
    {
      key: 'sessions',
      label: 'Buổi học',
      icon: <CalendarOutlined />,
      iconClass: 'bg-amber-50 text-amber-600',
      value: (
        <>
          <span>{activeSessions.length}</span>
          {isOffline && course.totalSessionsExpected != null && (
            <span className="text-sm font-normal text-slate-400 ml-1">
              / {course.totalSessionsExpected}
            </span>
          )}
        </>
      ),
    },
    {
      key: 'status',
      label: 'Trạng thái',
      icon: <CheckCircleOutlined />,
      iconClass: 'bg-emerald-50 text-emerald-600',
      value: (
        <span className="text-base font-semibold">
          {isCompleted
            ? completedStatusLabel
            : enrollmentStatusLabel}
        </span>
      ),
    },
  ];

  const tabItems = [
    {
      key: 'resources',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <BookOutlined />
          Nội dung ({course.resources?.length || 0})
        </span>
      ),
      children: (
        <CourseResourceTree
          resources={course.resources || []}
          onSelectResource={handleSelectResource}
        />
      ),
    },
    {
      key: 'info',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <InfoCircleOutlined />
          Tổng quan
        </span>
      ),
      children: (
        <CourseOverviewCard
          course={course}
          enrollment={enrollment}
          certificateScores={enrollment?.certificateScores
            ?? documents.find((doc) => doc.courseId === courseId)?.scores}
        />
      ),
    },
  ];

  if (course.certificateTypeId) {
    tabItems.push({
      key: 'certificate',
      label: <span className="inline-flex items-center gap-1.5"><TrophyOutlined />Chứng chỉ</span>,
      children: documents.length ? (
        <div className="space-y-3">
          {documents.map((doc) => (
            <Card
              key={doc.id}
              size="small"
              title={doc.certificateTypeName || 'Chứng chỉ'}
              extra={<Tag color={doc.status === 'ISSUED' ? 'green' : 'red'}>{doc.status === 'ISSUED' ? 'Đã phát hành' : 'Đã thu hồi'}</Tag>}
            >
              <Space direction="vertical" size={6}>
                <span>Số hiệu: <strong>{doc.documentNo}</strong></span>
                {doc.issuedAt && <span>Ngày cấp: {dayjs(doc.issuedAt).format('DD/MM/YYYY')}</span>}
                {doc.expiresAt && <span>Hiệu lực đến: {dayjs(doc.expiresAt).format('DD/MM/YYYY')}</span>}
                {doc.cefrLevel && <span>CEFR: <Tag color="purple">{doc.cefrLevel}</Tag></span>}
                <Button
                  icon={<FilePdfOutlined />}
                  disabled={doc.status !== 'ISSUED'}
                  onClick={() => void downloadDocument(doc.id)}
                >
                  Xem / Tải PDF
                </Button>
              </Space>
            </Card>
          ))}
        </div>
      ) : (
        <Alert type="info" showIcon message="Chưa có chứng chỉ được phát hành cho khóa học này." description="Chứng chỉ sẽ xuất hiện tại đây sau khi được duyệt và phát hành." />
      ),
    });
  }

  if (isOffline) {
    tabItems.push({
      key: 'attendance',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <CalendarOutlined />
          Điểm danh & Buổi học ({attendance.length || activeSessions.length})
        </span>
      ),
      children: (
        <Table
          size="small"
          rowKey="sessionId"
          dataSource={attendance}
          pagination={false}
          rowClassName={(row) => row.sessionId === requestedSessionId ? 'bg-blue-50' : ''}
          locale={{ emptyText: 'Chưa có dữ liệu điểm danh cho khóa học này.' }}
          columns={[
            {
              title: 'Buổi học',
              render: (_, row) =>
                row.sessionTitle ||
                `Buổi #${row.sessionNumber ?? row.sessionId}`,
            },
            {
              title: 'Ngày học',
              dataIndex: 'sessionDate',
              render: (val: string | null) =>
                val ? dayjs(val).format('DD/MM/YYYY') : 'Chưa cập nhật',
            },
            {
              title: 'Điểm danh',
              dataIndex: 'status',
              render: (val: string) => {
                if (val === 'PRESENT')
                  return <Tag color="success">Có mặt</Tag>;
                if (val === 'ABSENT') return <Tag color="error">Vắng</Tag>;
                if (val === 'EXCUSED')
                  return <Tag color="warning">Vắng có phép</Tag>;
                return <Tag>Chưa điểm danh</Tag>;
              },
            },
            {
              title: 'Xin nghỉ phép',
              key: 'leave',
              width: 190,
              render: (_, row) => {
                const openForm = () => {
                  setLeaveTarget(row);
                  leaveForm.resetFields();
                };
                const reason = row.leaveRequestReason ?? undefined;
                const sessionEnded = row.sessionEndTime
                  ? dayjs(row.sessionEndTime).isBefore(dayjs())
                  : false;
                const attendanceTaken = !!row.status && row.status !== 'NOT_MARKED';
                const leaveBlockedReason = enrollment?.status !== 'ACTIVE'
                  ? 'Chỉ học viên đang học mới có thể tạo đơn xin nghỉ phép'
                  : sessionEnded
                    ? 'Buổi học đã kết thúc — không thể tạo đơn xin nghỉ'
                    : attendanceTaken
                      ? 'Buổi học này đã được điểm danh — không thể tạo đơn xin nghỉ phép'
                      : absenceThresholdReached
                        ? `Bạn đã đạt ngưỡng vắng tối đa ${course?.maxAbsencePercent ?? 20}%, không thể tạo đơn xin nghỉ phép`
                        : null;

                if (row.leaveRequestStatus === 'PENDING') {
                  return (
                    <span>
                      <Tag color="orange" title={reason}>Chờ duyệt</Tag>
                      <Popconfirm
                        title="Thu hồi đơn xin nghỉ?"
                        description="Đơn sẽ bị hủy và giảng viên sẽ không còn thấy đơn này để duyệt."
                        okText="Thu hồi"
                        cancelText="Không"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => void cancelLeave(row)}
                      >
                        <Button
                          size="small"
                          type="link"
                          danger
                          loading={cancellingLeaveId === row.leaveRequestId}
                        >Thu hồi</Button>
                      </Popconfirm>
                    </span>
                  );
                }
                if (row.leaveRequestStatus === 'APPROVED') {
                  return <Tag color="green" title={reason}>Đã duyệt</Tag>;
                }
                if (row.leaveRequestStatus === 'REJECTED') {
                  return (
                    <span>
                      <Tag color="red" title={reason}>Bị từ chối</Tag>
                      {leaveBlockedReason ? (
                        <Tooltip title={leaveBlockedReason}>
                          <Button size="small" type="link" disabled>Gửi lại</Button>
                        </Tooltip>
                      ) : (
                        <Button size="small" type="link" onClick={openForm}>Gửi lại</Button>
                      )}
                    </span>
                  );
                }
                if (leaveBlockedReason) {
                  return (
                    <Tooltip title={leaveBlockedReason}>
                      <Button size="small" disabled>Tạo đơn</Button>
                    </Tooltip>
                  );
                }
                return <Button size="small" onClick={openForm}>Tạo đơn</Button>;
              },
            },
          ]}
        />
      ),
    });
  }

  const tabOrder: Record<string, number> = {
    info: 0,
    resources: 1,
    attendance: 2,
    certificate: 3,
  };
  tabItems.sort((left, right) => (tabOrder[left.key] ?? 99) - (tabOrder[right.key] ?? 99));

  return (
    <PageContainer>
      <PageHeader
        title={course.title}
        subtitle={
          <div className="flex flex-wrap items-center gap-2.5 mt-1">
            <Tag className="!m-0 !font-mono !text-xs !font-medium !rounded-md !bg-slate-50 !border-slate-200 !text-slate-600">
              {course.code}
            </Tag>
            {enrollment?.status && (
              <Tag color={enrollmentStatusColor}>
                {enrollmentStatusLabel}
              </Tag>
            )}
            <StatusTag status={course.courseType} />

            <span className="text-slate-300 hidden sm:inline select-none">
              |
            </span>

            <Tooltip title={statusHint.tooltip} placement="bottomLeft">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium cursor-help transition-colors ${statusHint.className}`}
              >
                {statusHint.icon}
                <span>{statusHint.text}</span>
                <InfoCircleOutlined className="text-[11px] opacity-60" />
              </span>
            </Tooltip>
          </div>
        }
        backButton
        backTo="/student/courses"
      />

      <Modal
        title={`Xin nghỉ phép - ${leaveTarget?.sessionTitle || (leaveTarget ? `Buổi #${leaveTarget.sessionNumber ?? leaveTarget.sessionId}` : '')}`}
        open={!!leaveTarget}
        okText="Gửi đơn"
        confirmLoading={leaveSubmitting}
        onCancel={() => { setLeaveTarget(null); leaveForm.resetFields(); }}
        onOk={() => leaveForm.submit()}
        destroyOnHidden
      >
        <Form form={leaveForm} layout="vertical" onFinish={submitLeaveRequest}>
          <div className="mb-3">
            <span className="text-slate-500">
              Buổi học: {leaveTarget?.sessionTitle || (leaveTarget ? `Buổi #${leaveTarget.sessionNumber ?? leaveTarget.sessionId}` : 'Chưa chọn buổi học')}
              {leaveTarget?.sessionDate ? ` · ${dayjs(leaveTarget.sessionDate).format('DD/MM/YYYY')}` : ''}
            </span>
          </div>
          <Form.Item
            name="reason"
            label="Lý do xin nghỉ"
            rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập lý do xin nghỉ' }]}
          >
            <Input.TextArea rows={4} placeholder="Nhập lý do xin nghỉ phép cho buổi học này..." />
          </Form.Item>
          <span className="text-xs text-slate-500">
            Đơn sẽ được gửi đến giảng viên phụ trách buổi học để xem xét.
          </span>
        </Form>
      </Modal>

      <Row gutter={[14, 14]} className="mb-4">
        {statItems.map((item) => (
          <Col xs={12} sm={6} key={item.key}>
            <Card
              styles={{ body: { padding: '16px 18px' } }}
              className="h-full !rounded-xl border-slate-200/90 shadow-none"
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                  {item.label}
                </span>
                <span
                  className={`w-7 h-7 rounded-lg inline-flex items-center justify-center text-sm shrink-0 ${item.iconClass}`}
                >
                  {item.icon}
                </span>
              </div>

              <div className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                {item.value}
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card
        styles={{ body: { padding: '6px 20px 20px' } }}
        className="!rounded-xl border-slate-200/90 shadow-none"
      >
        <Tabs
          activeKey={activeTab === 'certificate' && !course.certificateTypeId ? 'resources' : activeTab}
          onChange={handleTabChange}
          items={tabItems}
          moreIcon={null}
          className="[&_.ant-tabs-nav]:!mb-5 [&_.ant-tabs-nav-list]:!flex-nowrap"
        />
      </Card>
    </PageContainer>
  );
};

export default CourseLearnPage;
