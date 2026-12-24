import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from 'antd';
import {
  ArrowLeftOutlined,
  AuditOutlined,
  BookOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CreditCardOutlined,
  FileTextOutlined,
  GlobalOutlined,
  HomeOutlined,
  LinkOutlined,
  PhoneOutlined,
  PictureOutlined,
  PlayCircleOutlined,
  QuestionCircleOutlined,
  ReadOutlined,
  SendOutlined,
  SoundOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import { courseApi, resourceApi, sessionApi } from '@/services/api/course';
import { enrollmentApi } from '@/services/api/enrollment';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import { useLocaleStore } from '@/stores/localeStore';
import { translate } from '@/locales';
import { translatePublicCategory } from '@/locales/publicEn';
import type {
  CourseDetailResponse,
  ResourceTreeResponse,
  ResourceType,
  SessionResponse,
} from '@/services/types/course';

import MoneyDisplay from '@/components/common/MoneyDisplay';
import DateDisplay from '@/components/common/DateDisplay';
import LeadRegistrationModal from '@/components/lead/LeadRegistrationModal';
import LeadRegistrationForm from '@/components/lead/LeadRegistrationForm';
import FloatingLeadButton from '@/components/lead/FloatingLeadButton';

type PurchaseStatus = 'CHECKING' | 'AVAILABLE' | 'OWNED' | 'IN_PROGRESS';
type TabKey = 'overview' | 'curriculum' | 'schedule' | 'process';
type TranslateFn = (key: string, defaultText?: string) => string;

interface CourseDetailData {
  id: number;
  course: CourseDetailResponse | null;
  resourceTree: ResourceTreeResponse[];
  sessions: SessionResponse[];
}

const DAY_LABELS_VI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const DAY_LABELS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const RESOURCE_ICON: Record<ResourceType, ReactNode> = {
  CHAPTER: <BookOutlined />,
  LESSON: <ReadOutlined />,
  VIDEO: <PlayCircleOutlined />,
  PDF: <FileTextOutlined />,
  SLIDE: <FileTextOutlined />,
  AUDIO: <SoundOutlined />,
  QUIZ: <QuestionCircleOutlined />,
  ASSIGNMENT: <FileTextOutlined />,
  LINK: <LinkOutlined />,
  DOCUMENT: <FileTextOutlined />,
  IMAGE: <PictureOutlined />,
};

const clock = (value?: string) => {
  if (!value) return '';
  const index = value.indexOf('T');
  const raw = index >= 0 ? value.slice(index + 1) : value;
  return raw.slice(0, 5);
};

const localDate = (value?: string) => {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const dateParts = (value: string | undefined, isEn: boolean) => {
  const date = localDate(value);
  if (!date) return null;
  const locale = isEn ? 'en-US' : 'vi-VN';
  return {
    day: new Intl.DateTimeFormat(locale, { day: '2-digit' }).format(date),
    month: new Intl.DateTimeFormat(locale, { month: 'short' }).format(date),
    weekday: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date),
  };
};

const countResources = (items: ResourceTreeResponse[]): number =>
  items.reduce((total, item) => total + 1 + countResources(item.children ?? []), 0);

interface CurriculumListProps {
  items: ResourceTreeResponse[];
  depth?: number;
  t: TranslateFn;
}

function CurriculumList({ items, depth = 0, t }: CurriculumListProps) {
  return (
    <ul className={depth === 0 ? 'cd-chapters' : 'cd-lessons'}>
      {items.map((item) => (
        <CurriculumNode key={item.id} item={item} depth={depth} t={t} />
      ))}
    </ul>
  );
}

interface CurriculumNodeProps {
  item: ResourceTreeResponse;
  depth: number;
  t: TranslateFn;
}

function CurriculumNode({ item, depth, t }: CurriculumNodeProps) {
  const [open, setOpen] = useState(depth === 0);
  const children = item.children ?? [];
  const hasChildren = children.length > 0;
  const icon = RESOURCE_ICON[item.resourceType] ?? <FileTextOutlined />;

  if (hasChildren) {
    return (
      <li className="cd-chapter">
        <button
          type="button"
          className={`cd-chapter-head${open ? ' is-open' : ''}`}
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          <span className="cd-chapter-icon">{icon}</span>
          <span className="cd-chapter-copy">
            <strong>{item.title}</strong>
            <em>
              {children.length} {t('detail.lessonsCount', 'bài học')}
            </em>
          </span>
          <span className={`cd-chapter-toggle${open ? ' is-open' : ''}`} aria-hidden="true" />
        </button>
        {open && <CurriculumList items={children} depth={depth + 1} t={t} />}
      </li>
    );
  }

  return (
    <li className="cd-lesson">
      <span className="cd-lesson-icon">{icon}</span>
      <span className="cd-lesson-title">{item.title}</span>
      <span className="cd-lesson-meta">
        {item.isFreePreview && <span className="cd-chip cd-chip--free">{t('detail.preview', 'Học thử')}</span>}
        {item.isRequired && <span className="cd-chip cd-chip--required">{t('detail.required', 'Bắt buộc')}</span>}
        {item.duration ? (
          <span className="cd-lesson-time">
            <ClockCircleOutlined /> {item.duration} {t('detail.minutes', 'phút')}
          </span>
        ) : null}
      </span>
    </li>
  );
}

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { t, isEn } = useTranslation();
  const dayLabels = isEn ? DAY_LABELS_EN : DAY_LABELS_VI;

  const numericId = Number(id);
  const validId = Number.isInteger(numericId) && numericId > 0;

  const [data, setData] = useState<CourseDetailData | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [consultModalOpen, setConsultModalOpen] = useState(false);
  const [enrollment, setEnrollment] = useState<{ courseId: number; status: PurchaseStatus } | null>(null);
  const loading = validId && data?.id !== numericId;
  const course = validId && data?.id === numericId ? data.course : null;
  const resourceTree = validId && data?.id === numericId ? data.resourceTree : [];
  const sessions = validId && data?.id === numericId ? data.sessions : [];

  useEffect(() => {
    if (!validId) return;
    let active = true;
    Promise.allSettled([
      courseApi.getById(numericId),
      resourceApi.getTree(numericId),
      sessionApi.list(numericId),
    ]).then(([courseRes, treeRes, sessionsRes]) => {
      if (!active) return;
      if (courseRes.status === 'rejected') {
        toast.error(translate(useLocaleStore.getState().locale, 'detail.errorNotFound', 'Không tìm thấy thông tin khóa học'));
      }
      setData({
        id: numericId,
        course: courseRes.status === 'fulfilled' ? courseRes.value : null,
        resourceTree: treeRes.status === 'fulfilled' && treeRes.value ? treeRes.value : [],
        sessions: sessionsRes.status === 'fulfilled' && sessionsRes.value ? sessionsRes.value : [],
      });
    });
    return () => {
      active = false;
    };
  }, [validId, numericId]);

  useEffect(() => {
    if (!course || !isAuthenticated) return;
    let active = true;
    const courseId = course.id;
    enrollmentApi
      .myEnrollments({ courseId, page: 0, size: 50 })
      .then((res) => {
        if (!active) return;
        const enrolled = (res.content ?? []).some(
          (item) => item.courseId === courseId && item.status !== 'TERMINATED',
        );
        let status: PurchaseStatus = 'AVAILABLE';
        if (enrolled) {
          status = course.courseType === 'ONLINE'
            ? 'OWNED'
            : course.status === 'FINISHED'
              ? 'AVAILABLE'
              : 'IN_PROGRESS';
        }
        setEnrollment({ courseId, status });
      })
      .catch(() => {
        if (active) setEnrollment({ courseId, status: 'AVAILABLE' });
      });
    return () => {
      active = false;
    };
  }, [course, isAuthenticated]);

  const purchaseStatus: PurchaseStatus = !course || !isAuthenticated
    ? 'AVAILABLE'
    : enrollment?.courseId === course.id
      ? enrollment.status
      : 'CHECKING';

  const handleBuyOnlineCourse = () => {
    if (!course) return;
    if (course.courseType === 'ONLINE' && purchaseStatus === 'OWNED') {
      toast(t('detail.alreadyOwned', 'Bạn đã mua khóa học này.'), { icon: '✅' });
      navigate(`/student/courses/${course.id}/learn`);
      return;
    }
    if (course.courseType === 'OFFLINE' && purchaseStatus === 'IN_PROGRESS') {
      toast(t('detail.cannotRepurchase', 'Bạn đang trong thời gian học khóa này, chưa thể mua lại.'), { icon: '⏳' });
      return;
    }
    navigate(`/checkout/${course.id}`);
  };

  if (loading) {
    return (
      <div className="cd-page">
        <div className="cd-skeleton">
          <div className="cd-skeleton-crumb" />
          <div className="cd-skeleton-hero">
            <div className="cd-skeleton-copy">
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="cd-skeleton-cover" />
          </div>
          <div className="cd-skeleton-grid">
            <div className="cd-skeleton-panel" />
            <div className="cd-skeleton-panel" />
          </div>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="cd-page">
        <div className="cd-state">
          <span className="cd-state-icon" aria-hidden="true">
            <BookOutlined />
          </span>
          <h1>{t('detail.notFoundTitle', 'Không tìm thấy khóa học')}</h1>
          <p>{t('detail.notFound', 'Khóa học không tồn tại hoặc đã ngừng phát hành')}</p>
          <div className="cd-state-actions">
            <Button type="primary" onClick={() => navigate('/courses')}>
              {t('detail.browseCourses', 'Quay lại danh mục khóa học')}
            </Button>
            <Button onClick={() => navigate('/contact')}>{t('detail.contactUs', 'Liên hệ tư vấn')}</Button>
          </div>
        </div>
      </div>
    );
  }

  const categoryLabel = course.categoryName
    ? (isEn ? translatePublicCategory(course.categoryName) : course.categoryName)
    : null;
  const typeLabel = course.courseType === 'ONLINE' ? 'ONLINE' : 'OFFLINE';
  const scheduleLabel = (course.scheduleDays ?? [])
    .map((day) => dayLabels[day - 1] || `${t('detail.day', 'Ngày')} ${day}`)
    .join(' · ');
  const timeLabel = course.sessionStartTime
    ? `${clock(course.sessionStartTime)}${course.sessionEndTime ? ` – ${clock(course.sessionEndTime)}` : ''}`
    : '';
  const discount = !course.isFree && course.oldPrice && course.oldPrice > course.price
    ? Math.round(((course.oldPrice - course.price) / course.oldPrice) * 100)
    : 0;

  const buyLabel = purchaseStatus === 'OWNED'
    ? t('detail.owned', 'Đã mua khóa học · Vào học ngay')
    : purchaseStatus === 'IN_PROGRESS'
      ? t('detail.inProgress', 'Đang trong thời gian khóa học')
      : course.isFree
        ? t('detail.startFree', 'Vào học ngay miễn phí')
        : t('detail.buyNow', 'Mua khóa học ngay');

  const buyDisabled = (isAuthenticated && purchaseStatus === 'CHECKING')
    || (course.courseType === 'OFFLINE' && purchaseStatus === 'IN_PROGRESS');

  const specs: { label: string; value: ReactNode }[] = [
    { label: t('detail.courseCode', 'Mã khóa học'), value: course.code },
    {
      label: t('detail.category', 'Danh mục đào tạo'),
      value: categoryLabel || t('detail.uncategorized', 'Chưa phân loại'),
    },
    {
      label: t('detail.format', 'Hình thức đào tạo'),
      value: course.courseType === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
    },
    {
      label: t('detail.learningMode', 'Chế độ học tập'),
      value: course.learningMode === 'SEQUENTIAL'
        ? t('detail.sequential', 'Học theo lộ trình tuần tự')
        : t('detail.selfPaced', 'Học tự do theo tiến độ'),
    },
    {
      label: t('detail.progressMethod', 'Cách tính tiến độ'),
      value: course.progressType === 'SESSION_BASED'
        ? t('detail.sessionBased', 'Theo từng buổi học')
        : t('detail.resourceBased', 'Theo hoàn thành bài học (Resource)'),
    },
    {
      label: t('detail.room', 'Phòng học'),
      value: course.roomName || (course.courseType === 'ONLINE'
        ? t('detail.onlineRoom', 'Phòng học trực tuyến')
        : t('detail.noRoom', 'Chưa xếp phòng')),
    },
    {
      label: t('detail.instructor', 'Giảng viên chính'),
      value: course.teacherName || t('detail.instructorTeam', 'Đội ngũ giáo viên ECMS'),
    },
    {
      label: t('detail.minStudents', 'Số học viên tối thiểu'),
      value: `${course.minStudents || 1} ${t('detail.students', 'học viên')}`,
    },
    {
      label: t('detail.maxStudents', 'Số học viên tối đa'),
      value: `${course.maxStudents || 25} ${t('detail.students', 'học viên')}`,
    },
    { label: t('detail.start', 'Ngày bắt đầu'), value: <DateDisplay value={course.startDate} format="short" /> },
    { label: t('detail.end', 'Ngày kết thúc dự kiến'), value: <DateDisplay value={course.endDate} format="short" /> },
  ];

  if (course.courseType === 'OFFLINE' && course.totalSessionsExpected) {
    specs.push({
      label: t('detail.totalSessions', 'Tổng số buổi dự kiến'),
      value: `${course.totalSessionsExpected} ${t('detail.sessions', 'buổi')}`,
    });
  }
  if (scheduleLabel) {
    specs.push({ label: t('detail.weeklySchedule', 'Lịch học trong tuần'), value: scheduleLabel });
  }
  if (timeLabel) {
    specs.push({ label: t('detail.time', 'Khung giờ học'), value: timeLabel });
  }

  const processSteps = [
    { title: t('detail.step1', 'Bước 1: Đăng ký tư vấn trực tuyến'), body: t('detail.step1Description', 'Khách hàng điền thông tin đăng ký quan tâm khóa học. Hệ thống tự động chuẩn hóa email, số điện thoại và chuyển hồ sơ vào hàng đợi ở trạng thái NEW.') },
    { title: t('detail.step2', 'Bước 2: Tư vấn viên liên hệ & kiểm tra đầu vào'), body: t('detail.step2Description', 'Tư vấn viên liên hệ trong 24 giờ để xếp lịch làm bài kiểm tra trình độ miễn phí. Kết quả giúp tư vấn viên đề xuất khóa học phù hợp với trình độ của bạn.') },
    { title: t('detail.step3', 'Bước 3: Xác nhận ghi danh & đóng cọc'), body: t('detail.step3Description', 'Hệ thống kiểm tra chỉ tiêu tuyển sinh của khóa học. Bộ phận học phí phát hành hóa đơn tiền cọc để khách hoàn tất thanh toán.') },
    { title: t('detail.step4', 'Bước 4: Cấp mã học viên & tài khoản'), body: t('detail.step4Description', 'Khi đóng cọc thành công, hệ thống tự động sinh mã học viên, kích hoạt trạng thái ACTIVE và gửi tài khoản qua email để học viên bắt đầu học tập.') },
  ];

  const includes = [
    t('detail.include1', 'Lộ trình học theo chuẩn quốc tế CEFR'),
    t('detail.include2', 'Kiểm tra đầu vào & tư vấn khóa học phù hợp'),
    t('detail.include3', 'Giảng viên đạt chuẩn IELTS 8.0+ & CELTA'),
    t('detail.include4', 'Kho tài liệu bài giảng & video học trực tuyến'),
    t('detail.include5', 'Cấp mã học viên & theo dõi kết quả học tập'),
  ];

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: 'overview', label: t('detail.overview', 'Tổng quan') },
    { key: 'curriculum', label: t('detail.resourcesTab', 'Đề cương'), count: countResources(resourceTree) || course.resources?.length },
    { key: 'schedule', label: t('detail.sessionsTabShort', 'Lịch học'), count: sessions.length },
    { key: 'process', label: t('detail.enrollmentProcess', 'Quy trình') },
  ];

  const renderOverview = () => (
    <div className="cd-stack">
      <section className="cd-block">
        <header className="cd-block-head">
          <span className="cd-block-index">01</span>
          <div>
            <h2>{t('detail.objectives', 'Mục tiêu & Nội dung khóa học')}</h2>
            <p>{t('detail.objectivesLead', 'Những gì bạn sẽ học và cách khóa học được thiết kế để đưa bạn tới mục tiêu.')}</p>
          </div>
        </header>
        <p className="cd-prose">
          {course.description || t('detail.defaultDescription', 'Khóa học cung cấp lộ trình bài bản, toàn diện giúp học viên nâng cao năng lực tiếng Anh theo chuẩn quốc tế.')}
        </p>
      </section>

      {course.outcomes && course.outcomes.length > 0 && (
        <section className="cd-block">
          <header className="cd-block-head">
            <span className="cd-block-index">02</span>
            <div>
              <h2>{t('detail.outcomes', 'Chuẩn đầu ra cam kết')}</h2>
              <p>{t('detail.outcomesLead', 'Các năng lực cụ thể bạn sẽ đạt được sau khi hoàn thành khóa học.')}</p>
            </div>
          </header>
          <ol className="cd-outcomes">
            {course.outcomes.map((outcome, index) => (
              <li key={outcome}>
                <span className="cd-outcome-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="cd-outcome-text">{outcome}</span>
                <CheckCircleFilled className="cd-outcome-check" aria-hidden="true" />
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="cd-block">
        <header className="cd-block-head">
          <span className="cd-block-index">{course.outcomes && course.outcomes.length > 0 ? '03' : '02'}</span>
          <div>
            <h2>{t('detail.specifications', 'Thông số khóa học')}</h2>
            <p>{t('detail.specsLead', 'Thông tin khóa học, lịch trình và đội ngũ giảng dạy.')}</p>
          </div>
        </header>
        <dl className="cd-specs">
          {specs.map((spec) => (
            <div className="cd-spec" key={spec.label}>
              <dt>{spec.label}</dt>
              <dd>{spec.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );

  const renderCurriculum = () => (
    <div className="cd-stack">
      <section className="cd-block">
        <header className="cd-block-head">
          <span className="cd-block-index">01</span>
          <div>
            <h2>{t('detail.curriculum', 'Chương trình đào tạo chi tiết')}</h2>
            <p>{t('detail.curriculumDescription', 'Chương trình được biên soạn chuẩn hóa theo từng chương và bài học, kết hợp video, bài đọc và trắc nghiệm thực hành.')}</p>
          </div>
        </header>

        {resourceTree.length > 0 ? (
          <div className="cd-curriculum">
            <div className="cd-curriculum-bar">
              <span>
                <BookOutlined /> {resourceTree.length} {t('detail.chaptersCount', 'chương')}
              </span>
              <span>
                <ReadOutlined /> {countResources(resourceTree)} {t('detail.lessonsCount', 'bài học')}
              </span>
            </div>
            <CurriculumList items={resourceTree} t={t} />
          </div>
        ) : course.resources && course.resources.length > 0 ? (
          <ul className="cd-chapters">
            {course.resources.map((resource) => (
              <li className="cd-lesson" key={resource.id}>
                <span className="cd-lesson-icon">
                  {RESOURCE_ICON[resource.resourceType] ?? <FileTextOutlined />}
                </span>
                <span className="cd-lesson-title">{resource.title}</span>
                <span className="cd-lesson-meta">
                  {resource.isFreePreview && <span className="cd-chip cd-chip--free">{t('detail.preview', 'Học thử')}</span>}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="cd-empty-note">
            <BookOutlined />
            <p>{t('detail.emptyCurriculum', 'Đề cương chi tiết đang được cập nhật bởi ban chuyên môn')}</p>
          </div>
        )}
      </section>
    </div>
  );

  const renderSchedule = () => (
    <div className="cd-stack">
      <section className="cd-block">
        <header className="cd-block-head">
          <span className="cd-block-index">01</span>
          <div>
            <h2>{t('detail.sessionSchedule', 'Lịch trình các buổi học')}</h2>
            <p>{t('detail.sessionDescription', 'Thời gian cụ thể của từng buổi học, giảng viên đứng lớp và phòng học.')}</p>
          </div>
        </header>

        {sessions.length > 0 ? (
          <ol className="cd-timeline">
            {sessions.map((session) => {
              const parts = dateParts(session.sessionDate, isEn);
              const teacher = session.effectiveTeacherName || session.teacherName;
              const room = session.effectiveRoomName || session.roomName;
              return (
                <li className="cd-session" key={session.id}>
                  <div className="cd-session-date">
                    {parts ? (
                      <>
                        <strong>{parts.day}</strong>
                        <span>{parts.month}</span>
                        <em>{parts.weekday}</em>
                      </>
                    ) : (
                      <strong>--</strong>
                    )}
                  </div>
                  <div className="cd-session-body">
                    <div className="cd-session-top">
                      <h3>{session.title || `${t('detail.sessionNumber', 'Buổi')} ${session.sessionNumber}`}</h3>
                      <span className={`cd-chip cd-chip--status cd-status-${session.status.toLowerCase()}`}>
                        {t(`status.${session.status}`, session.status)}
                      </span>
                    </div>
                    <div className="cd-session-meta">
                      <span>
                        <ClockCircleOutlined /> {clock(session.startTime)} – {clock(session.endTime)}
                      </span>
                      {teacher && (
                        <span>
                          <UserOutlined /> {teacher}
                        </span>
                      )}
                      {room && (
                        <span>
                          <HomeOutlined /> {room}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="cd-session-number">#{session.sessionNumber}</span>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="cd-empty-note">
            <CalendarOutlined />
            <p>{t('detail.emptySessions', 'Lịch các buổi học chi tiết sẽ được công bố trước ngày khai giảng khóa học.')}</p>
          </div>
        )}
      </section>
    </div>
  );

  const renderProcess = () => (
    <div className="cd-stack">
      <section className="cd-block">
        <header className="cd-block-head">
          <span className="cd-block-index">01</span>
          <div>
            <h2>{t('detail.enrollmentTitle', 'Từ khách tiềm năng đến học viên chính thức')}</h2>
            <p>{t('detail.enrollmentLead', 'Bốn bước rõ ràng để bạn chọn đúng khóa học, đúng trình độ.')}</p>
          </div>
        </header>
        <ol className="cd-process">
          {processSteps.map((step, index) => (
            <li className="cd-process-step" key={step.title}>
              <span className="cd-process-num">{String(index + 1).padStart(2, '0')}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );

  return (
    <div className="cd-page">
      <div className="cd-crumb-bar">
        <nav className="cd-crumb" aria-label={t('detail.breadcrumbAria', 'Đường dẫn')}>
          <Link to="/">{t('detail.home', 'Trang chủ')}</Link>
          <span aria-hidden="true">/</span>
          <Link to="/courses">{t('detail.courses', 'Khóa học')}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{course.title}</span>
        </nav>
        <button type="button" className="cd-back" onClick={() => navigate('/courses')}>
          <ArrowLeftOutlined /> {t('detail.backToCatalog', 'Quay lại danh mục')}
        </button>
      </div>

      <section className="cd-hero">
        <span className="cd-hero-grid" aria-hidden="true" />
        <span className="cd-hero-orbit" aria-hidden="true" />
        <div className="cd-hero-inner">
          <div className="cd-hero-copy">
            <div className="cd-tags">
              <span className={`cd-chip cd-chip--type ${course.courseType === 'ONLINE' ? 'is-online' : 'is-offline'}`}>
                {course.courseType === 'ONLINE' ? <GlobalOutlined /> : <HomeOutlined />}
                {typeLabel}
              </span>
              {categoryLabel && <span className="cd-chip cd-chip--category">{categoryLabel}</span>}
              {course.isFree && <span className="cd-chip cd-chip--free">{t('detail.free', 'Miễn phí')}</span>}
              <span className="cd-chip cd-chip--code">{course.displayCode || course.code}</span>
            </div>

            <h1 className="cd-title">{course.title}</h1>
            <p className="cd-lead">
              {course.shortDescription || t('detail.defaultDescription', 'Khóa học cung cấp lộ trình bài bản, toàn diện giúp học viên nâng cao năng lực tiếng Anh theo chuẩn quốc tế.')}
            </p>

            <div className="cd-facts">
              <div className="cd-fact">
                <span className="cd-fact-icon"><UserOutlined /></span>
                <span className="cd-fact-copy">
                  <em>{t('detail.teacher', 'Giảng viên')}</em>
                  <strong>{course.teacherName || t('detail.teacherDefault', 'Chuyên gia ECMS')}</strong>
                </span>
              </div>
              <div className="cd-fact">
                <span className="cd-fact-icon"><CalendarOutlined /></span>
                <span className="cd-fact-copy">
                  <em>{t('detail.startDate', 'Khai giảng')}</em>
                  <strong>
                    {course.startDate
                      ? new Intl.DateTimeFormat(isEn ? 'en-US' : 'vi-VN', { dateStyle: 'medium' }).format(localDate(course.startDate) ?? new Date())
                      : t('detail.continuous', 'Tuyển sinh liên tục')}
                  </strong>
                </span>
              </div>
              <div className="cd-fact">
                <span className="cd-fact-icon"><TeamOutlined /></span>
                <span className="cd-fact-copy">
                  <em>{t('detail.classSize', 'Sĩ số')}</em>
                  <strong>
                    {typeof course.maxStudents === 'number' && course.maxStudents > 0 ? (() => {
                      const remainingSeats = Math.max(0, course.maxStudents - (course.currentStudents ?? 0));
                      const remainingText = remainingSeats > 0
                        ? t('detail.remainingSeats', 'Còn {count} chỗ').replace('{count}', String(remainingSeats))
                        : t('detail.fullSeats', 'Hết chỗ');
                      return `${course.currentStudents}/${course.maxStudents} · ${remainingText}`;
                    })() : (
                      `${course.currentStudents}/∞ ${t('detail.students', 'học viên')}`
                    )}
                  </strong>
                </span>
              </div>
              <div className="cd-fact">
                <span className="cd-fact-icon"><AuditOutlined /></span>
                <span className="cd-fact-copy">
                  <em>{t('detail.placement', 'Kiểm tra đầu vào')}</em>
                  <strong>{t('detail.free100', 'Miễn phí 100%')}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="cd-hero-media">
            <div className="cd-cover">
              {course.thumbnailUrl ? (
                <img src={course.thumbnailUrl} alt={course.title} />
              ) : (
                <span className="cd-cover-fallback">
                  <BookOutlined />
                  <strong>ECMS</strong>
                </span>
              )}
              <span className="cd-cover-tag">{typeLabel}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="cd-shell">
        <div className="cd-layout">
          <div className="cd-main">
            <div className="cd-tabs-slot">
              <div
                className="cd-tabs"
                role="tablist"
                aria-label={t('detail.tabsAria', 'Nội dung khóa học')}
              >
                {tabs.map((tab) => (
                  <button
                    type="button"
                    key={tab.key}
                    role="tab"
                    aria-selected={activeTab === tab.key}
                    className={`cd-tab${activeTab === tab.key ? ' is-active' : ''}`}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    {tab.label}
                    {typeof tab.count === 'number' && tab.count > 0 && <span className="cd-tab-count">{tab.count}</span>}
                  </button>
                ))}
              </div>
            </div>

            <div className="cd-panel" role="tabpanel">
              {activeTab === 'overview' && renderOverview()}
              {activeTab === 'curriculum' && renderCurriculum()}
              {activeTab === 'schedule' && renderSchedule()}
              {activeTab === 'process' && renderProcess()}
            </div>

            <section className="cd-consult">
              <div className="cd-consult-copy">
                <h2>{t('detail.consultTitle', 'Hoặc đăng ký nhận tư vấn chi tiết')}</h2>
                <p>
                  {t('detail.consultDescription', 'Chuyên viên ECMS sẽ gọi điện tư vấn chi tiết lộ trình, giải đáp thắc mắc và gợi ý khóa học phù hợp nhất với bạn.')}
                </p>
                <ul className="cd-consult-points">
                  <li><CheckCircleFilled /> {t('detail.consultPoint1', 'Xác định trình độ miễn phí')}</li>
                  <li><CheckCircleFilled /> {t('detail.consultPoint2', 'Gợi ý lộ trình theo mục tiêu')}</li>
                  <li><CheckCircleFilled /> {t('detail.consultPoint3', 'Phản hồi trong 24 giờ')}</li>
                </ul>
                <a className="cd-consult-phone" href="tel:19008888">
                  <PhoneOutlined /> 1900 8888
                </a>
              </div>
              <div className="cd-consult-form">
                <LeadRegistrationForm initialCourseId={course.id} />
              </div>
            </section>
          </div>

          <aside className="cd-side">
            <div className="cd-dock">
              <div className="cd-dock-head">
                <span className={`cd-chip cd-chip--type ${course.courseType === 'ONLINE' ? 'is-online' : 'is-offline'}`}>
                  {typeLabel}
                </span>
                {categoryLabel && <span className="cd-dock-cat">{categoryLabel}</span>}
              </div>

              <div className="cd-price-block">
                <span className="cd-price-label">{t('detail.tuitionTitle', 'Học phí khóa học')}</span>
                <div className="cd-price-row">
                  <strong className="cd-price">
                    <MoneyDisplay value={course.isFree ? 0 : course.price} />
                  </strong>
                  {discount > 0 && <span className="cd-discount">-{discount}%</span>}
                </div>
                {!course.isFree && course.oldPrice && course.oldPrice > course.price && (
                  <del className="cd-price-old">
                    <MoneyDisplay value={course.oldPrice} showFree={false} />
                  </del>
                )}
              </div>

              <div className="cd-dock-actions">
                <Button
                  type="primary"
                  size="large"
                  block
                  icon={course.isFree ? <PlayCircleOutlined /> : <CreditCardOutlined />}
                  onClick={handleBuyOnlineCourse}
                  disabled={buyDisabled}
                  className="cd-buy-btn"
                >
                  {buyLabel}
                </Button>
                <Button
                  size="large"
                  block
                  icon={<SendOutlined />}
                  onClick={() => setConsultModalOpen(true)}
                  className="cd-consult-btn"
                >
                  {t('detail.consultNow', 'Đăng ký nhận tư vấn ngay')}
                </Button>
                {course.courseType === 'OFFLINE' && (
                  <Button
                    size="large"
                    block
                    icon={<AuditOutlined />}
                    onClick={() => setConsultModalOpen(true)}
                    className="cd-test-btn"
                  >
                    {t('detail.registerTest', 'Đăng ký kiểm tra trình độ đầu vào')}
                  </Button>
                )}
              </div>

              <div className="cd-dock-includes">
                <h3>{t('detail.includes', 'Khóa học này bao gồm:')}</h3>
                <ul>
                  {includes.map((item) => (
                    <li key={item}>
                      <CheckCircleFilled aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="cd-dock-help">
                <span>{t('detail.quickHelp', 'Cần hỗ trợ tư vấn gấp?')}</span>
                <a href="tel:19008888">
                  <PhoneOutlined /> 1900 8888 – 028 1234 5678
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <div className="cd-buybar">
        <div className="cd-buybar-price">
          <span>{t('detail.tuition', 'Học phí')}</span>
          <strong><MoneyDisplay value={course.isFree ? 0 : course.price} /></strong>
        </div>
        <Button
          type="primary"
          size="large"
          icon={course.isFree ? <PlayCircleOutlined /> : <CreditCardOutlined />}
          onClick={handleBuyOnlineCourse}
          disabled={buyDisabled}
        >
          {purchaseStatus === 'OWNED' ? t('detail.ownedShort', 'Vào học') : t('detail.buyShort', 'Mua ngay')}
        </Button>
      </div>

      <LeadRegistrationModal
        open={consultModalOpen}
        initialCourseId={course.id}
        initialCourseTitle={course.title}
        onClose={() => setConsultModalOpen(false)}
      />

      <FloatingLeadButton onClick={() => setConsultModalOpen(true)} />
    </div>
  );
}
