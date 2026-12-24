// src/pages/instructor/CourseEditPage.tsx
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  Tabs,
  Card,
  Space,
  Row,
  Col,
  Button,
  Modal,
  Tag,
} from 'antd';
import {
  SendOutlined,
  RollbackOutlined,
  CopyOutlined,
  TeamOutlined,
  DollarOutlined,
  BookOutlined,
  CalendarOutlined,
  InfoCircleOutlined,
  QuestionCircleOutlined,
  CheckSquareOutlined,
  BarChartOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import PageContainer from '@/components/common/PageContainer';
import PageLoading from '@/components/feedback/PageLoading';
import ErrorState from '@/components/feedback/ErrorState';
import PageHeader from '@/components/common/PageHeader';
import StatusTag from '@/components/common/StatusTag';
import MoneyDisplay from '@/components/common/MoneyDisplay';

import CourseOverviewTab from '@/components/course/CourseOverviewTab';
import CourseCopyModal from '@/components/course/CourseCopyModal';
import ResourceManager from '@/components/course/ResourceManager';
import CourseSessionList from '@/components/course/CourseSessionList';
import CourseAttendanceMatrix from '@/components/course/CourseAttendanceMatrix';
import CourseQuestionList from '@/components/course/CourseQuestionList';
import QuizListCard from '@/components/course/QuizListCard';
import CourseEnrollmentList from '@/components/course/CourseEnrollmentList';
import CourseProgressCharts from '@/components/course/CourseProgressCharts';
import CourseCertificateTab from '@/components/course/certificate/CourseCertificateTab';

import { courseApi } from '@/services/api/course';
import { requestApi } from '@/services/api/request/requestApi';
import type { CourseDetailResponse } from '@/services/types/course/course';
import { resolveMaxCertificateScore } from '@/utils/courseScore';

type CourseOwnerFields = {
  teacherId?: number;
  createdById?: number;
  teacher?: { id?: number } | null;
  createdBy?: { id?: number } | null;
};

const extractLecturerAccountId = (
  course: CourseDetailResponse | null,
): number | undefined => {
  const c = course as (CourseDetailResponse & CourseOwnerFields) | null;
  if (!c) return undefined;
  const candidate =
    c.teacherId ?? c.teacher?.id ?? c.createdById ?? c.createdBy?.id;
  return typeof candidate === 'number' && candidate > 0 ? candidate : undefined;
};

const extractErrorMessage = (err: unknown, fallback: string): string => {
  const e = err as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  return e?.response?.data?.message || e?.message || fallback;
};

const COURSE_TAB_KEYS = ['info', 'resources', 'questions', 'quizzes', 'enrollments', 'certificates', 'progress', 'sessions', 'attendance'];

const CourseEditPage = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const courseId = Number(id);
  const requestedTab = searchParams.get('tab');
  const requestedSessionId = Number(searchParams.get('sessionId'));
  const requestedEnrollmentId = Number(searchParams.get('enrollmentId'));
  const initialTab = requestedTab && COURSE_TAB_KEYS.includes(requestedTab) ? requestedTab : 'info';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [course, setCourse] = useState<CourseDetailResponse | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [isWithdrawingReview, setIsWithdrawingReview] = useState(false);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);

  useEffect(() => {
    setActiveTab(requestedTab && COURSE_TAB_KEYS.includes(requestedTab) ? requestedTab : 'info');
  }, [courseId, requestedTab]);

  const handleTabChange = (key: string) => {
    setActiveTab(key);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', key);
    setSearchParams(nextParams, { replace: true });
  };

  const handleInitialAttendanceSessionOpened = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('sessionId');
    nextParams.delete('enrollmentId');
    setSearchParams(nextParams, { replace: true });
  };

  const fetchCourse = useCallback(
    async (isSilent = false) => {
      if (!courseId || Number.isNaN(courseId)) {
        setError('ID khóa học không hợp lệ');
        if (!isSilent) setIsInitialLoading(false);
        return;
      }

      if (!isSilent) setIsInitialLoading(true);
      try {
        const data = await courseApi.getById(courseId);
        setCourse(data);
        setError(null);
      } catch (err) {
        setError(extractErrorMessage(err, 'Không tải được khóa học'));
      } finally {
        if (!isSilent) setIsInitialLoading(false);
      }
    },
    [courseId],
  );

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  const handleSilentRefresh = useCallback(
    () => fetchCourse(true),
    [fetchCourse],
  );

  const handleSubmitReview = () => {
    if (!course) return;

    Modal.confirm({
      title: (
        <span className="text-[16px] font-bold text-slate-900">
          Gửi yêu cầu kiểm duyệt khóa học
        </span>
      ),
      width: 480,
      content: (
        <div className="space-y-2 pt-1 text-[13.5px] leading-relaxed text-slate-600">
          <p className="m-0">
            Bạn có chắc muốn gửi khóa học{' '}
            <span className="font-semibold text-slate-900">{course.title}</span>{' '}
            để kiểm duyệt?
          </p>
          <p className="m-0 text-slate-500">
            Sau khi gửi, khóa học sẽ{' '}
            <span className="font-semibold text-slate-700">
              tạm khóa chỉnh sửa
            </span>{' '}
            cho đến khi có kết quả duyệt từ quản trị viên.
          </p>
        </div>
      ),
      okText: 'Gửi yêu cầu',
      okButtonProps: {
        icon: <SendOutlined />,
        className: '!rounded-lg !font-medium',
      },
      cancelText: 'Hủy',
      cancelButtonProps: { className: '!rounded-lg' },
      onOk: async () => {
        setIsSubmittingReview(true);
        try {
          await requestApi.create({
            requestType: 'COURSE_REVIEW',
            title: `Kiểm duyệt khóa học: ${course.title}`,
            description: `Yêu cầu kiểm duyệt khóa học "${course.code}" trước khi xuất bản.`,
            targetEntityId: course.id,
            payload: {
              courseId: course.id,
              courseCode: course.code,
              courseTitle: course.title,
              courseType: course.courseType,
              price: course.price,
            },
          });

          toast.success('Đã gửi yêu cầu kiểm duyệt thành công');
          handleSilentRefresh();
        } catch (err) {
          toast.error(
            extractErrorMessage(err, 'Không gửi được yêu cầu kiểm duyệt'),
          );
        } finally {
          setIsSubmittingReview(false);
        }
      },
    });
  };

  const handleWithdrawReview = () => {
    if (!course) return;

    Modal.confirm({
      title: (
        <span className="text-[16px] font-bold text-slate-900">
          Thu hồi yêu cầu kiểm duyệt
        </span>
      ),
      width: 480,
      content: (
        <div className="space-y-2 pt-1 text-[13.5px] leading-relaxed text-slate-600">
          <p className="m-0">
            Bạn có chắc muốn thu hồi yêu cầu kiểm duyệt của khóa học{' '}
            <span className="font-semibold text-slate-900">{course.title}</span>
            ?
          </p>
          <p className="m-0 text-slate-500">
            Khóa học sẽ chuyển về trạng thái{' '}
            <span className="font-semibold text-slate-700">
              Bản nháp (DRAFT)
            </span>{' '}
            để bạn tiếp tục chỉnh sửa và gửi duyệt lại sau.
          </p>
        </div>
      ),
      okText: 'Thu hồi yêu cầu',
      okButtonProps: {
        danger: true,
        icon: <RollbackOutlined />,
        className: '!rounded-lg !font-medium',
      },
      cancelText: 'Hủy',
      cancelButtonProps: { className: '!rounded-lg' },
      onOk: async () => {
        setIsWithdrawingReview(true);
        try {
          await courseApi.withdrawReview(course.id);
          toast.success('Đã thu hồi yêu cầu kiểm duyệt');
          handleSilentRefresh();
        } catch (err) {
          toast.error(
            extractErrorMessage(err, 'Không thể thu hồi yêu cầu kiểm duyệt'),
          );
        } finally {
          setIsWithdrawingReview(false);
        }
      },
    });
  };

  const isOffline = course?.courseType === 'OFFLINE';
  const isLocked = course?.status !== 'DRAFT';
  const isResourceReadOnly =
    course?.status !== 'DRAFT' && course?.status !== 'ONGOING';
  const canSubmitReview = course?.status === 'DRAFT';
  const isPendingReview = course?.status === 'PENDING_REVIEW';

  const totalSessionsExpected = course?.totalSessionsExpected;
  const currentSessionsCount = useMemo(
    () =>
      (course?.sessions || []).filter((s) => s.status !== 'CANCELLED').length,
    [course?.sessions],
  );

  const lecturerAccountId = useMemo(
    () => extractLecturerAccountId(course),
    [course],
  );

  const loadedCourseId = course?.id;
  const loadedCourseTitle = course?.title;
  const currentCourseOption = useMemo(
    () =>
      loadedCourseId && loadedCourseTitle
        ? [{ id: loadedCourseId, title: loadedCourseTitle }]
        : [],
    [loadedCourseId, loadedCourseTitle],
  );

  if (isInitialLoading) return <PageLoading tip="Đang tải khóa học..." />;
  if (error) {
    return (
      <ErrorState
        title="Không thể tải khóa học"
        description={error}
        onRetry={() => fetchCourse()}
      />
    );
  }
  if (!course) return <ErrorState description="Không tìm thấy khóa học" />;

  const statItems = [
    {
      key: 'students',
      label: 'Học viên',
      icon: <TeamOutlined />,
      iconClass: 'bg-blue-50 text-blue-600',
      value: (
        <>
          <span>{course.currentStudents}</span>
          {course.maxStudents != null && (
            <span className="text-sm font-normal text-slate-400 ml-1">
              / {course.maxStudents}
            </span>
          )}
        </>
      ),
    },
    {
      key: 'price',
      label: 'Học phí',
      icon: <DollarOutlined />,
      iconClass: 'bg-emerald-50 text-emerald-600',
      value: <MoneyDisplay value={Number(course.price)} />,
    },
    {
      key: 'resources',
      label: 'Học liệu',
      icon: <BookOutlined />,
      iconClass: 'bg-violet-50 text-violet-600',
      value: <span>{course.resources?.length || 0}</span>,
    },
    {
      key: 'sessions',
      label: 'Buổi học',
      icon: <CalendarOutlined />,
      iconClass: 'bg-amber-50 text-amber-600',
      value: (
        <>
          <span>{currentSessionsCount}</span>
          {isOffline && (
            <span className="text-sm font-normal text-slate-400 ml-1">
              / {totalSessionsExpected ?? '—'}
            </span>
          )}
        </>
      ),
    },
  ];

  const tabItems = [
    {
      key: 'info',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <InfoCircleOutlined />
          Tổng quan
        </span>
      ),
      children: (
        <CourseOverviewTab course={course} onRefresh={handleSilentRefresh} />
      ),
    },
    {
      key: 'resources',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <BookOutlined />
          Nội dung ({course.resources?.length || 0})
        </span>
      ),
      children: (
        <ResourceManager
          courseId={courseId}
          courseStatus={course.status}
          resources={course.resources || []}
          onRefresh={handleSilentRefresh}
          readOnly={isResourceReadOnly}
        />
      ),
    },
    {
      key: 'questions',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <QuestionCircleOutlined />
          Câu hỏi
        </span>
      ),
      children: (
        <CourseQuestionList
          courseId={courseId}
          accountId={lecturerAccountId}
          courses={currentCourseOption}
        />
      ),
    },
    {
      key: 'quizzes',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <CheckSquareOutlined />
          Quiz
        </span>
      ),
      children: (
        <QuizListCard
          courseId={courseId}
          accountId={lecturerAccountId}
          courses={currentCourseOption}
        />
      ),
    },
    {
      key: 'enrollments',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <TeamOutlined />
          {course.courseType === 'ONLINE' ? 'Người mua' : 'Học viên'}
        </span>
      ),
      children: (
        <CourseEnrollmentList
          courseId={courseId}
          courseType={course.courseType}
          courseStatus={course.status}
          maxCertificateScore={resolveMaxCertificateScore(course)}
          certificateTypeId={course.certificateTypeId}
          certificateTypeCode={course.certificateTypeCode}
          course={course}
        />
      ),
    },
    {
      key: 'certificates',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <SafetyCertificateOutlined />
          Chứng chỉ
        </span>
      ),
      children: (
        <CourseCertificateTab
          courseId={courseId}
          certificateTypeId={course.certificateTypeId}
          courseStatus={course.status}
          showPreviewAction={false}
        />
      ),
    },
    {
      key: 'progress',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <BarChartOutlined />
          Tiến độ
        </span>
      ),
      children: <CourseProgressCharts courseId={courseId} />,
    },
  ];

  if (isOffline) {
    tabItems.splice(2, 0, {
      key: 'sessions',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <CalendarOutlined />
          {totalSessionsExpected != null
            ? `Buổi học (${currentSessionsCount}/${totalSessionsExpected})`
            : `Buổi học (${currentSessionsCount})`}
        </span>
      ),
      children: (
        <CourseSessionList
          courseId={courseId}
          course={course}
          sessions={course.sessions || []}
          onRefresh={handleSilentRefresh}
          readOnly={isLocked}
        />
      ),
    });
    tabItems.splice(3, 0, {
      key: 'attendance',
      label: <span>Điểm danh</span>,
      children: (
        <CourseAttendanceMatrix
          courseId={courseId}
          courseStatus={course.status}
          mode="instructor"
          initialSessionId={Number.isFinite(requestedSessionId) && requestedSessionId > 0
            ? requestedSessionId
            : undefined}
          initialEnrollmentId={Number.isFinite(requestedEnrollmentId) && requestedEnrollmentId > 0
            ? requestedEnrollmentId
            : undefined}
          onInitialSessionOpened={handleInitialAttendanceSessionOpened}
        />
      ),
    });
  }

  return (
    <PageContainer>
      <PageHeader
        title={course.title}
        subtitle={
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <Tag className="!m-0 !font-mono !text-xs !font-medium !rounded-md !bg-slate-50 !border-slate-200 !text-slate-600">
              {course.code}
            </Tag>
            <StatusTag status={course.status} />
            <StatusTag status={course.courseType} />
          </div>
        }
        backButton
        backTo="/instructor/courses"
        extra={
          <Space size={8} wrap>
            <Button
              icon={<CopyOutlined />}
              onClick={() => setIsCopyModalOpen(true)}
              className="!rounded-lg !font-medium"
            >
              Nhân bản
            </Button>

            {canSubmitReview && (
              <Button
                type="primary"
                icon={<SendOutlined />}
                loading={isSubmittingReview}
                onClick={handleSubmitReview}
                className="!rounded-lg !font-medium"
              >
                Gửi kiểm duyệt
              </Button>
            )}

            {isPendingReview && (
              <Button
                danger
                icon={<RollbackOutlined />}
                loading={isWithdrawingReview}
                onClick={handleWithdrawReview}
                className="!rounded-lg !font-medium"
              >
                Thu hồi yêu cầu
              </Button>
            )}
          </Space>
        }
      />

      <Row gutter={[12, 12]} className="mb-4">
        {statItems.map((item) => (
          <Col xs={12} sm={6} key={item.key}>
            <Card
              styles={{ body: { padding: '14px 16px' } }}
              className="h-full !rounded-xl border-slate-200/90 shadow-none"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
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
          activeKey={activeTab}
          onChange={handleTabChange}
          items={tabItems}
          className="[&_.ant-tabs-nav]:!mb-5 [&_.ant-tabs-nav-list]:!flex-nowrap"
        />
      </Card>

      <CourseCopyModal
        open={isCopyModalOpen}
        course={course}
        mode="instructor"
        onClose={() => setIsCopyModalOpen(false)}
      />
    </PageContainer>
  );
};

export default CourseEditPage;
