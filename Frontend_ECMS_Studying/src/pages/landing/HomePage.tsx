import { useState, useEffect } from 'react';
import {
  Button,
  Card,
  Modal,
  Spin,
  Typography,
} from 'antd';
import {
  ArrowRightOutlined,
  CloseOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { courseApi } from '@/services/api/course';
// Nếu báo lỗi không tìm thấy, đổi thành: import { courseApi } from '@/services/api/course/courseApi';

import type { CourseResponse } from '@/services/types/course';
import MoneyDisplay from '@/components/common/MoneyDisplay';
import LeadRegistrationModal from '@/components/lead/LeadRegistrationModal';
import StatusLookupSection from '@/components/lead/StatusLookupSection';
import FloatingLeadButton from '@/components/lead/FloatingLeadButton';
import heroImg from '@/assets/hero-learning.png';
import ecmsLogo from '@/assets/ecms-logo.png';
import { useTranslation } from '@/hooks/useTranslation';

const { Title, Paragraph, Text } = Typography;

const features = [
  {
    title: 'Khóa học đa dạng',
    desc: 'Khóa học trực tuyến và trực tiếp tại trung tâm với giáo trình chuẩn quốc tế.',
  },
  {
    title: 'Giảng viên chuẩn quốc tế',
    desc: 'Đội ngũ giáo viên giàu kinh nghiệm, sở hữu chứng chỉ IELTS 8.0+ và CELTA/TESOL.',
  },
  {
    title: 'Đánh giá đầu vào miễn phí',
    desc: 'Bài kiểm tra trình độ chính xác giúp xác định đúng trình độ và lộ trình tối ưu.',
  },
  {
    title: 'Cam kết chuẩn đầu ra',
    desc: 'Hỗ trợ kèm 1-1, cam kết kết quả học tập và cấp chứng nhận hoàn thành khóa học.',
  },
];

const routeStops = [
  {
    title: 'Đăng ký qua biểu mẫu hoặc đường dây nóng',
    desc: 'Hệ thống tự động tiếp nhận hồ sơ tư vấn và điều phối tư vấn viên phụ trách liên hệ hẹn lịch làm bài.',
  },
  {
    title: 'Thực hiện bài kiểm tra & ghi nhận điểm số',
    desc: 'Khách hoàn thành bài kiểm tra; hệ thống tự động gợi ý trình độ tương ứng dựa trên điểm số.',
  },
  {
    title: 'Tư vấn lộ trình & đề xuất khóa học',
    desc: 'Tư vấn viên giới thiệu khóa học, học phí và kiểm tra chỉ tiêu tuyển sinh để hoàn tất đăng ký.',
  },
];

const levels = [
  {
    band: 'A1 – A2',
    name: 'Cơ bản',
    desc: 'Củng cố ngữ pháp, từ vựng và phản xạ giao tiếp cơ bản.',
  },
  {
    band: 'B1 – B2',
    name: 'Trung cấp / IELTS 4.5 – 6.0',
    desc: 'Nghe – nói thuyết trình, viết luận và làm quen bài thi chuẩn hóa.',
  },
  {
    band: 'C1 – C2',
    name: 'Nâng cao / IELTS 6.5+',
    desc: 'Luyện thi chuyên sâu, tiếng Anh học thuật cho du học và công việc.',
  },
];

const tickerItems = [
  'ONLINE',
  'OFFLINE',
  'Kiểm tra trình độ miễn phí',
  'Lộ trình theo năng lực',
  'Đồng hành 24/7',
];

function HomeSparkles({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  return (
    <div className={`home-sparkles home-sparkles--${tone}`} aria-hidden="true">
      <span className="home-sparkle home-sparkle--one">✦</span>
      <span className="home-sparkle home-sparkle--two">✧</span>
      <span className="home-sparkle home-sparkle--three">✦</span>
      <span className="home-sparkle home-sparkle--four">✧</span>
    </div>
  );
}

function HomeEducationIcon({ kind }: { kind: 'book' | 'pencil' | 'cap' }) {
  const icons = { book: '📚', pencil: '✏️', cap: '🎓' };

  return (
    <span className={`home-education-icon home-education-icon--${kind}`} aria-hidden="true">
      {icons[kind]}
    </span>
  );
}

const getRemainingSeats = (course: CourseResponse): number | null => {
  if (typeof course.maxStudents !== 'number' || course.maxStudents <= 0) {
    return null;
  }
  return Math.max(0, course.maxStudents - (course.currentStudents ?? 0));
};

export default function HomePage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  // Modal states
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [selectedCourseForModal, setSelectedCourseForModal] = useState<CourseResponse | null>(null);
  const localizedTickerItems = tickerItems.map((item, index) =>
    t(
      ['home.ticker.online', 'home.ticker.offline', 'home.ticker.test', 'home.ticker.path', 'home.ticker.support'][index],
      item
    )
  );

  // Xử lý khi đóng popup tư vấn
  const handleCloseLeadModal = () => {
    setLeadModalOpen(false);
    setSelectedCourseForModal(null);
  };

  const handleOpenConsultForCourse = (course: CourseResponse) => {
    setSelectedCourseForModal(course);
    setLeadModalOpen(true);
  };

  const handleOnlineCheckout = (course: CourseResponse) => {
    navigate(`/checkout/${course.id}`);
  };

  const dismissWelcome = () => {
    window.sessionStorage.setItem('ecms-home-welcome-dismissed', 'true');
    setWelcomeOpen(false);
  };

  const exploreHomeSection = (sectionId: string) => {
    dismissWelcome();
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 180);
  };

  useEffect(() => {
    if (window.sessionStorage.getItem('ecms-home-welcome-dismissed')) return;

    const timer = window.setTimeout(() => setWelcomeOpen(true), 500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    courseApi
      .search({ page: 0, size: 6, status: 'PUBLISHED' })
      .then((res) => {
        if (res?.content) {
          setCourses(res.content);
        }
      })
      .catch((err) => {
        console.warn('Không thể tải khóa học nổi bật:', err);
      })
      .finally(() => setLoadingCourses(false));
  }, []);

  useEffect(() => {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)
    ) {
      return;
    }

    const sections = document.querySelectorAll<HTMLElement>(
      '.public-home > section:not(.home-stage), .public-home > .home-ticker'
    );
    const observer = new IntersectionObserver(
      (entries, currentObserver) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            currentObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
    );

    sections.forEach((section) => {
      section.classList.add('home-reveal');
      observer.observe(section);
    });

    return () => observer.disconnect();
  }, []);

  return (
    <div className="public-home">
      <Modal
        open={welcomeOpen}
        onCancel={dismissWelcome}
        footer={null}
        centered
        width={540}
        closable={false}
        keyboard
        maskClosable
        className="home-welcome-modal"
        styles={{
          root: { padding: 0, background: 'transparent' },
          container: {
            padding: 0,
            borderRadius: 32,
            background: '#ffffff',
            boxShadow: 'none',
          },
          body: { padding: 0, background: '#ffffff' },
        }}
      >
        <div className="home-welcome">
          <button
            className="home-welcome-close"
            type="button"
            onClick={dismissWelcome}
            aria-label={t('home.welcome.close', 'Đóng lời chào mừng')}
          >
            <CloseOutlined />
          </button>

          <div className="home-welcome-poster">
            <div className="home-welcome-copy">
              <div className="home-welcome-emblem">
                <img src={ecmsLogo} alt="ECMS" />
              </div>
              <span className="home-welcome-kicker">{t('home.welcome.kicker', 'CHÀO MỪNG ĐẾN ECMS')}</span>
              <Title level={2} className="home-welcome-title">
                <span>{t('home.welcome.title1', 'Học đúng trình độ,')}</span>
                <span>{t('home.welcome.title2', 'tiến bộ đúng hướng.')}</span>
              </Title>
              <Button
                type="primary"
                className="home-welcome-cta"
                onClick={() => exploreHomeSection('open-classes-section')}
              >
                {t('home.welcome.cta', 'Khám phá ngay')} <ArrowRightOutlined />
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* HERO ---------------------------------------------------------- */}
      <section className="home-stage">
        <HomeSparkles tone="dark" />
        <div className="home-stage-inner">
          <div className="stage-copy">
            <Title className="stage-title">
              {t('home.hero.title1', 'Học tiếng Anh')}
              <br />
              <span className="stage-title-mark">{t('home.hero.title2', 'đúng lộ trình.')}</span>
            </Title>

            <Paragraph className="stage-lead">
              {t('home.hero.description', 'Lộ trình học tập cá nhân hóa được thiết kế dựa trên kết quả bài kiểm tra trình độ đầu vào. Đội ngũ tư vấn viên đồng hành 24/7 giúp bạn chọn đúng khóa học, đúng mục tiêu với chi phí tối ưu.')}
            </Paragraph>

            <div className="stage-actions">
              <Button
                type="primary"
                size="large"
                onClick={() => setLeadModalOpen(true)}
                className="stage-cta-primary"
              >
                {t('home.hero.cta', 'Đăng ký tư vấn ngay')}
                <ArrowRightOutlined className="stage-cta-arrow" />
              </Button>
            </div>

            <ul className="stage-facts">
              <li>{t('home.hero.fact1', 'Tư vấn viên phản hồi trong 24h')}</li>
              <li>{t('home.hero.fact2', 'Miễn phí 100% bài kiểm tra đầu vào')}</li>
              <li>{t('home.hero.fact3', 'Bảo mật dữ liệu cá nhân')}</li>
              <li>{t('home.hero.fact4', 'Chính sách ưu đãi học viên cũ')}</li>
            </ul>
          </div>

          <div className="stage-visual">
            <div className="stage-halo" />
            <div className="stage-doodles" aria-hidden="true">
              <span className="stage-doodle stage-doodle--books">📚</span>
              <span className="stage-doodle stage-doodle--idea">💡</span>
              <span className="stage-doodle stage-doodle--cap">🎓</span>
            </div>
            <div className="stage-photo">
              <img src={heroImg} alt={t('home.hero.imageAlt', 'Học viên ECMS học tiếng Anh cùng giáo viên')} />
            </div>

            <div className="stage-sticker stage-sticker--test">
              <span>
                {t('home.hero.sticker', 'Kiểm tra trình độ miễn phí')}
              </span>
            </div>

            <div className="stage-sticker stage-sticker--level">
              <span>A1</span>
              <span aria-hidden="true">→</span>
              <span>C2</span>
            </div>
          </div>
        </div>
      </section>

      {/* TICKER -------------------------------------------------------- */}
      <div className="home-ticker" aria-hidden="true">
        <div className="home-ticker-track">
          {[0, 1].map((group) => (
            <div className="home-ticker-group" key={group}>
              {localizedTickerItems.map((item) => (
                <span className="home-ticker-item" key={`${group}-${item}`}>
                  <svg className="home-ticker-star" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 0C13.55 7.45 16.55 10.45 24 12 16.55 13.55 13.55 16.55 12 24 10.45 16.55 7.45 13.55 0 12 7.45 10.45 10.45 7.45 12 0Z" />
                  </svg>
                  {item}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* KHÓA HỌC ĐANG MỞ ---------------------------------------------- */}
      <section id="open-classes-section" className="class-section">
        <HomeSparkles />
        <HomeEducationIcon kind="book" />
        <div className="class-head">
          <div>
            <Title level={2} className="class-title">
              {t('home.classes.title', 'Khóa học đang mở')}
            </Title>
            <Paragraph type="secondary" className="class-lead">
              {t('home.classes.description', 'Khám phá các khóa học được thiết kế sát thực tế, đáp ứng mọi nhu cầu từ học sinh đến người đi làm.')}
            </Paragraph>
          </div>
          <Button type="link" size="large" onClick={() => navigate('/courses')} className="class-all-link">
            {t('home.classes.all', 'Xem tất cả khóa học')}
          </Button>
        </div>

        {loadingCourses ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <Spin size="large" />
          </div>
        ) : courses.length === 0 ? (
          <Card className="class-empty">
            <Title level={4} style={{ marginTop: 0 }}>
              {t('home.classes.emptyTitle', 'Đang cập nhật danh sách khóa học mới')}
            </Title>
            <Paragraph type="secondary">
              {t('home.classes.emptyDescription', 'Vui lòng để lại thông tin để nhận thông báo về khóa học mới nhất.')}
            </Paragraph>
            <Button type="primary" onClick={() => setLeadModalOpen(true)}>
              {t('home.classes.consult', 'Nhận tư vấn ngay')}
            </Button>
          </Card>
        ) : (
          <div className="class-rail">
            {courses.slice(0, 3).map((c) => {
              const remainingSeats = getRemainingSeats(c);
              return (
              <article className="class-pass" key={c.id}>
                <Link
                  to={`/courses/${c.id}`}
                  className="class-pass-link"
                  aria-label={t('home.classes.detailAria', `Xem chi tiết khóa học ${c.title}`)}
                >
                <div className="class-pass-media">
                  {c.thumbnailUrl ? (
                    <img src={c.thumbnailUrl} alt={c.title} />
                  ) : (
                    <div className="class-pass-fallback" aria-hidden="true">
                      <span>ECMS</span>
                    </div>
                  )}
                </div>

                <div className="class-pass-body">
                  {c.categoryName && <span className="class-pass-cat">{c.categoryName}</span>}
                  <Title level={3} className="class-pass-title" ellipsis={{ rows: 2 }}>
                    {c.title}
                  </Title>
                  <Paragraph type="secondary" ellipsis={{ rows: 2 }} className="class-pass-desc">
                    {c.shortDescription || t('home.classes.defaultDescription', 'Khóa học cung cấp lộ trình từ nền tảng đến nâng cao.')}
                  </Paragraph>

                  <div className="class-pass-foot">
                    {remainingSeats !== null && (
                      <div className={`class-pass-seats${remainingSeats === 0 ? ' is-full' : ''}`}>
                        <TeamOutlined />
                        <span>
                          {remainingSeats > 0
                            ? t('home.classes.remainingSeats', 'Còn {count} chỗ').replace('{count}', String(remainingSeats))
                            : t('home.classes.fullSeats', 'Hết chỗ')}
                        </span>
                      </div>
                    )}
                    <div className="class-pass-price">
                      <span>{t('home.classes.tuition', 'Học phí:')}</span>
                      <strong>
                        <MoneyDisplay value={c.isFree ? 0 : c.price} />
                      </strong>
                      {!c.isFree && c.oldPrice && c.oldPrice > c.price && (
                        <del className="class-pass-old-price">
                          <MoneyDisplay value={c.oldPrice} showFree={false} />
                        </del>
                      )}
                    </div>
                  </div>
                </div>
                </Link>

                <div className="class-pass-actions">
                  <Button
                    size="middle"
                    onClick={() => handleOpenConsultForCourse(c)}
                    className="btn-outline"
                  >
                    {t('home.classes.advice', 'Tư vấn')}
                  </Button>
                  <Button
                    type="primary"
                    size="middle"
                    onClick={() => handleOnlineCheckout(c)}
                    className="btn-ink"
                  >
                    {c.isFree ? t('home.classes.join', 'Vào học') : t('home.classes.buy', 'Mua ngay')}
                  </Button>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>

      {/* PLACEMENT TEST: 3 CHẶNG --------------------------------------- */}
      <section id="placement-test-section" className="route-section home-emphasis-section">
        <HomeSparkles tone="dark" />
        <HomeEducationIcon kind="pencil" />
        <div className="route-inner">
          <div className="route-head">
            <div>
              <Title level={2} className="route-title">
                {t('home.placement.title', 'Kiểm tra trình độ đầu vào')}
              </Title>
              <Paragraph className="route-lead">
                {t('home.placement.description', 'Theo quy chuẩn học thuật tại ECMS, mỗi học viên trước khi xếp lớp đều được tham gia bài kiểm tra đánh giá năng lực toàn diện theo ba chặng:')}
              </Paragraph>
            </div>

          </div>

          <ol className="route-track">
          {routeStops.map((stop, index) => (
              <li className="route-stop" key={stop.title}>
                <div className="route-stop-copy">
                  <Text strong className="route-stop-title">
                  {t(`home.placement.step${index + 1}.title`, stop.title)}
                  </Text>
                <Paragraph className="route-stop-desc">
                  {t(`home.placement.step${index + 1}.desc`, stop.desc)}
                </Paragraph>
                </div>
                {index < routeStops.length - 1 && (
                  <svg
                    className="route-connector"
                    viewBox="0 0 78 56"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M3 10 C34 10 34 46 66 46" />
                    <path className="route-connector-arrow" d="m59 39 8 7-9 5" />
                  </svg>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* THANG TRÌNH ĐỘ ------------------------------------------------- */}
      <section id="international-levels-section" className="levels-section">
        <HomeSparkles />
        <HomeEducationIcon kind="cap" />
        <div className="levels-inner">
          <div className="levels-copy">
            <Title level={2} className="levels-title">
              {t('home.levels.title', 'Thang trình độ chuẩn quốc tế')}
            </Title>
            <Paragraph type="secondary" className="levels-lead">
              {t('home.levels.description', 'Tương quan giữa điểm đánh giá đầu vào và các chứng chỉ quốc tế tại ECMS. Mỗi bậc thang mở ra mục tiêu học tập rõ ràng hơn.')}
            </Paragraph>

            <ul className="levels-points">
              <li>{t('home.levels.point1', 'Xác định đúng trình độ hiện tại')}</li>
              <li>{t('home.levels.point2', 'Lộ trình cá nhân hóa theo mục tiêu')}</li>
              <li>{t('home.levels.point3', 'Theo dõi tiến độ qua từng bậc')}</li>
            </ul>

          </div>

          <div className="levels-stairs">
          {levels.map((level, index) => (
              <div className="level-step" key={level.band}>
                <div className="level-step-main">
                  <span className="level-band">{level.band}</span>
                  <Text strong className="level-name">
                    {t(
                      ['home.levels.basic', 'home.levels.intermediate', 'home.levels.advanced'][index],
                      level.name
                    )}
                  </Text>
                </div>
                <Paragraph type="secondary" className="level-desc">
                  {t(
                    ['home.levels.basicDesc', 'home.levels.intermediateDesc', 'home.levels.advancedDesc'][index],
                    level.desc
                  )}
                </Paragraph>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TRA CỨU HỒ SƠ -------------------------------------------------- */}
      <section id="status-lookup-section" className="home-lookup">
        <HomeSparkles />
        <StatusLookupSection onRegisterClick={() => setLeadModalOpen(true)} />
      </section>

      {/* VÌ SAO CHỌN ECMS (notes wall) --------------------------------- */}
      <section id="why-ecms-section" className="wall-section">
        <HomeSparkles tone="dark" />
        <div className="wall-inner">
          <div className="wall-head">
            <Title level={2} className="wall-title">
              {t('home.why.title', 'Tại sao chọn ECMS?')}
            </Title>
            <Paragraph className="wall-lead">
              {t('home.why.description', 'Môi trường giáo dục hiện đại, chuyên nghiệp cùng cam kết chất lượng đào tạo hàng đầu.')}
            </Paragraph>
          </div>

          <div className="wall-notes">
            {features.map((f, i) => (
              <article className={`wall-note wall-note--${i + 1}`} key={f.title}>
                <Title level={3} className="wall-note-title">
                  {t(`home.why.feature${i + 1}.title`, f.title)}
                </Title>
                <Paragraph className="wall-note-desc">{t(`home.why.feature${i + 1}.desc`, f.desc)}</Paragraph>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CỔNG HỌC VIÊN -------------------------------------------------- */}
      <section className="gate-section">
        <div className="gate">
          <HomeSparkles />
          <div className="gate-copy">
            <Title level={2} className="gate-title">
              {t('home.gate.title', 'Bạn đã là học viên của ECMS?')}
            </Title>
            <Paragraph className="gate-lead">
              {t('home.gate.description', 'Sau khi hoàn tất đóng cọc thành công, hệ thống đã cấp cho bạn tài khoản học viên với tên đăng nhập là email. Đăng nhập ngay để truy cập khóa học, làm bài tập và theo dõi điểm số.')}
            </Paragraph>
          </div>

          <div className="gate-actions">
            <Button
              type="primary"
              size="large"
              className="gate-login"
              onClick={() => navigate('/login')}
            >
              {t('home.gate.login', 'Đăng nhập cổng học tập')}
            </Button>
            <Button
              size="large"
              onClick={() => navigate('/contact')}
              className="gate-contact"
            >
              {t('home.gate.contact', 'Liên hệ phòng học vụ')}
            </Button>
          </div>
        </div>
      </section>

      {/* MODALS -------------------------------------------------------- */}
      <LeadRegistrationModal
        open={leadModalOpen}
        initialCourseId={selectedCourseForModal?.id}
        initialCourseTitle={selectedCourseForModal?.title}
        onClose={handleCloseLeadModal}
      />

      <FloatingLeadButton onClick={() => setLeadModalOpen(true)} />
    </div>
  );
}
