import { useNavigate } from 'react-router-dom';
import { Avatar, Card, Col, Rate, Row, Tag, Typography } from 'antd';
import {
  TrophyOutlined,
  CheckCircleFilled,
  BookOutlined,
  StarFilled,
  MessageOutlined,
  SearchOutlined,
  SafetyCertificateFilled,
  CalendarOutlined,
  RightOutlined,
} from '@ant-design/icons';
import ecmsLogo from '@/assets/ecms-logo.png';
import { STUDENT_STORIES } from '@/data/studentStories';
import type { CourseResponse } from '@/services/types/course';

const { Title, Text, Paragraph } = Typography;

interface AchievementItem {
  id: string;
  studentName: string;
  initials: string;
  avatarBg: string;
  categoryKey: string;
  categoryLabel: string;
  overallLabel: string;
  overallScore: string;
  subScores: { label: string; score: string }[];
  courseKeyword: string;
  fallbackCourseTitle: string;
}

interface ReviewItem {
  id: string;
  studentName: string;
  initials: string;
  avatarBg: string;
  date: string;
  rating: number;
  courseKeyword: string;
  fallbackCourseTitle: string;
  achievementBadge: string;
  content: string;
}

const ACHIEVEMENTS: AchievementItem[] = [
  {
    id: 'ach-1',
    studentName: 'NGUYỄN CÔNG GIA NGHĨA',
    initials: 'GN',
    avatarBg: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)',
    categoryKey: 'IELTS',
    categoryLabel: 'IELTS',
    overallLabel: 'OVERALL',
    overallScore: '8.0',
    subScores: [
      { label: 'LISTENING', score: '8.5' },
      { label: 'READING', score: '9.0' },
      { label: 'WRITING', score: '7.0' },
      { label: 'SPEAKING', score: '6.5' },
    ],
    courseKeyword: 'ielts',
    fallbackCourseTitle: 'Khóa IELTS Intensive',
  },
  {
    id: 'ach-2',
    studentName: 'NGUYỄN TRẦN MINH HÀO',
    initials: 'MH',
    avatarBg: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)',
    categoryKey: 'IELTS',
    categoryLabel: 'IELTS',
    overallLabel: 'OVERALL',
    overallScore: '7.0',
    subScores: [
      { label: 'LISTENING', score: '7.0' },
      { label: 'READING', score: '8.0' },
      { label: 'WRITING', score: '7.0' },
      { label: 'SPEAKING', score: '5.5' },
    ],
    courseKeyword: 'ielts',
    fallbackCourseTitle: 'Khóa IELTS Foundation',
  },
  {
    id: 'ach-3',
    studentName: 'TRẦN TÚ QUYÊN',
    initials: 'TQ',
    avatarBg: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
    categoryKey: 'TOEIC',
    categoryLabel: 'TOEIC',
    overallLabel: 'TỔNG ĐIỂM',
    overallScore: '735',
    subScores: [
      { label: 'NGHE ĐỌC', score: '735' },
      { label: 'NÓI VIẾT', score: '280' },
    ],
    courseKeyword: 'toeic',
    fallbackCourseTitle: 'Khóa TOEIC 4 Kỹ Năng',
  },
  {
    id: 'ach-4',
    studentName: 'LÊ HOÀNG NAM',
    initials: 'HN',
    avatarBg: 'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
    categoryKey: 'TOEIC',
    categoryLabel: 'TOEIC',
    overallLabel: 'TỔNG ĐIỂM',
    overallScore: '850',
    subScores: [
      { label: 'LISTENING', score: '445' },
      { label: 'READING', score: '405' },
    ],
    courseKeyword: 'toeic',
    fallbackCourseTitle: 'Khóa TOEIC Target 800+',
  },
];

const REVIEWS: ReviewItem[] = [
  {
    id: 'rev-1',
    studentName: 'Lê Khánh Huyền',
    initials: 'KH',
    avatarBg: '#2563eb',
    date: '12/2026',
    rating: 5,
    courseKeyword: 'toeic',
    fallbackCourseTitle: 'TOEIC 4 Kỹ Năng',
    achievementBadge: 'Đạt 735 TOEIC',
    content:
      'Mình từng học lớp tại ECMS và rất thích không khí ở đây. Lớp học năng động, thầy cô giảng bài dễ hiểu, luôn tạo cảm giác gần gũi và không áp lực. Nhờ vậy mình luyện thi mà không bị nhàm chán, tiến bộ nhanh hơn mong đợi!',
  },
  {
    id: 'rev-2',
    studentName: 'Vũ Minh Hà',
    initials: 'MH',
    avatarBg: '#0d9488',
    date: '11/2026',
    rating: 5,
    courseKeyword: 'giao tiếp',
    fallbackCourseTitle: 'Tiếng Anh Giao Tiếp',
    achievementBadge: 'Tự tin giao tiếp',
    content:
      'Mình đã học tại ECMS gần 1 năm và cực kỳ hài lòng. Giáo viên tận tâm, lớp học thân thiện, nội dung bài giảng thực tế và dễ áp dụng. Sau khóa học, khả năng phản xạ và tự tin giao tiếp tiếng Anh của mình tiến bộ rõ rệt.',
  },
  {
    id: 'rev-3',
    studentName: 'Nguyễn Hữu Đức Huy',
    initials: 'ĐH',
    avatarBg: '#4f46e5',
    date: '10/2026',
    rating: 5,
    courseKeyword: 'ielts',
    fallbackCourseTitle: 'IELTS Intensive',
    achievementBadge: 'Đạt 7.5 IELTS',
    content:
      'Mình rất thích các bài kiểm tra đánh giá định kỳ tại ECMS. Thi đều đặn giúp mình theo dõi tiến bộ rõ ràng, biết mình yếu ở đâu để cải thiện kịp thời. Đề thi và quy trình tổ chức cũng chuyên nghiệp y như thi thật!',
  },
  {
    id: 'rev-4',
    studentName: 'Nguyễn Thùy Cúc',
    initials: 'TC',
    avatarBg: '#db2777',
    date: '09/2026',
    rating: 5,
    courseKeyword: 'ielts',
    fallbackCourseTitle: 'IELTS Foundation',
    achievementBadge: 'Đạt 7.0 IELTS',
    content:
      'Giáo viên ở ECMS cực kỳ chất lượng, vừa có chuyên môn cao, vừa rất tận tâm. Thầy cô luôn sẵn sàng giải đáp mọi thắc mắc và hỗ trợ thêm ngoài giờ học. Nhờ sự hướng dẫn sát sao, mình cảm thấy việc học tiếng Anh dễ dàng hơn rất nhiều.',
  },
];

interface StudentReviewsSectionProps {
  courses?: CourseResponse[];
}

export default function StudentReviewsSection({ courses = [] }: StudentReviewsSectionProps) {
  const navigate = useNavigate();

  const findMatchedCourse = (keyword: string): CourseResponse | undefined => {
    const lower = keyword.toLowerCase();
    return courses.find(
      (c) =>
        c.title?.toLowerCase().includes(lower) ||
        c.categoryName?.toLowerCase().includes(lower),
    );
  };

  return (
    <section id="student-reviews-section" style={{ marginTop: 12 }}>
      {/* PHẦN 0: BANNER REVIEW HỌC VIÊN NỔI BẬT (ĐẦU TRANG) */}
      <div
        style={{
          background:
            'linear-gradient(135deg, #bae6fd 0%, #7dd3fc 50%, #93c5fd 100%)',
          borderRadius: 24,
          padding: '28px 28px 36px',
          marginBottom: 32,
          position: 'relative',
          overflow: 'hidden',
          border: '1px solid #7dd3fc',
          boxShadow: '0 16px 36px -18px rgba(14, 165, 233, 0.45)',
        }}
      >
        {/* Top bar: Logo + Search pill */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 24,
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '50%',
              width: 56,
              height: 56,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 6px 14px rgba(15, 23, 42, 0.12)',
              padding: 8,
            }}
          >
            <img src={ecmsLogo} alt="ECMS" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>

          <div
            style={{
              background: '#ffffff',
              borderRadius: 999,
              padding: '8px 20px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              boxShadow: '0 6px 16px rgba(15, 23, 42, 0.1)',
            }}
          >
            <Text strong style={{ color: '#1e3a8a', letterSpacing: '0.04em', fontSize: 13 }}>
              REVIEW HỌC VIÊN
            </Text>
            <SearchOutlined style={{ color: '#2563eb', fontSize: 16 }} />
          </div>
        </div>

        <Row gutter={[28, 24]} align="middle">
          {/* Left: Quote card */}
          <Col xs={24} lg={13}>
            <div
              style={{
                background: '#fff7f8',
                borderRadius: 24,
                padding: '28px 28px 24px',
                border: '2px solid #bfdbfe',
                boxShadow: '8px 10px 0px #2563eb',
              }}
            >
              <Paragraph
                style={{
                  fontSize: 15,
                  lineHeight: 1.7,
                  color: '#1e293b',
                  fontWeight: 500,
                  marginBottom: 20,
                }}
              >
                “Đây hong phải là seeding mà là 1 review chân thật. Mình đã hoàn thành khóa TOEIC 4 kỹ năng tại ECMS và đạt được kết quả thi hơn cả mong đợi. Mình rất vui vì chọn đúng trung tâm, từ cơ sở vật chất đến chất lượng giảng dạy và chăm sóc học viên đều 10/10. Các anh chị bên trung tâm hỗ trợ rất nhiệt tình, có thi thử đánh giá năng lực và lộ trình ôn luyện rõ ràng. Nếu bạn đang loay hoay không biết học ở đâu thì rất nên trải nghiệm ECMS nhé!”
              </Paragraph>
              <div style={{ textAlign: 'center' }}>
                <Tag
                  icon={<SafetyCertificateFilled />}
                  style={{
                    background: '#ea580c',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 999,
                    padding: '6px 20px',
                    fontSize: 14,
                    fontWeight: 700,
                  }}
                >
                  Xác nhận học viên
                </Tag>
              </div>
            </div>
          </Col>

          {/* Right: Highlighted Student Info + Score Card (Replacing human photo) */}
          <Col xs={24} lg={11}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, flexWrap: 'wrap' }}>
              <div>
                <Text strong style={{ color: '#1e3a8a', fontSize: 13, display: 'block', marginBottom: 4 }}>
                  HỌC VIÊN TIÊU BIỂU
                </Text>
                <div
                  style={{
                    background: '#1d4ed8',
                    color: '#ffffff',
                    padding: '8px 20px',
                    borderRadius: 8,
                    fontSize: 24,
                    fontWeight: 900,
                    letterSpacing: '0.03em',
                    marginBottom: 14,
                    display: 'inline-block',
                  }}
                >
                  TÚ QUYÊN
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontSize: 32, fontWeight: 900, color: '#1e3a8a', lineHeight: 1 }}>735</span>
                    <span style={{ fontSize: 15, fontWeight: 800, color: '#1e3a8a' }}>NGHE ĐỌC</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontSize: 32, fontWeight: 900, color: '#1e3a8a', lineHeight: 1 }}>280</span>
                    <span style={{ fontSize: 15, fontWeight: 800, color: '#1e3a8a' }}>NÓI VIẾT</span>
                  </div>
                </div>
              </div>

              {/* Stylized Certificate & Avatar Card */}
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: 20,
                  padding: 20,
                  textAlign: 'center',
                  boxShadow: '0 14px 28px rgba(15, 23, 42, 0.14)',
                  border: '2px solid #e0f2fe',
                  minWidth: 180,
                }}
              >
                <div style={{ position: 'relative', display: 'inline-block', marginBottom: 10 }}>
                  <Avatar
                    size={76}
                    style={{
                      background: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
                      fontSize: 26,
                      fontWeight: 800,
                      border: '3px solid #f0f9ff',
                    }}
                  >
                    TQ
                  </Avatar>
                  <div
                    style={{
                      position: 'absolute',
                      bottom: -2,
                      right: -2,
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      background: '#f59e0b',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '2px solid #fff',
                    }}
                  >
                    <TrophyOutlined style={{ fontSize: 12 }} />
                  </div>
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>CHỨNG CHỈ TOEIC</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>4 KỸ NĂNG</div>
              </div>
            </div>
          </Col>
        </Row>
      </div>

      {/* PHẦN 1: BẢNG VÀNG THÀNH TÍCH */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: 24,
          padding: '40px 28px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 10px 30px -18px rgba(15, 23, 42, 0.15)',
          marginBottom: 32,
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <Tag
            color="gold"
            icon={<TrophyOutlined />}
            style={{ fontWeight: 700, padding: '4px 12px', borderRadius: 999, marginBottom: 10 }}
          >
            VINH DANH HỌC VIÊN XUẤT SẮC
          </Tag>
          <Title level={2} style={{ margin: '0 0 8px', color: '#0f172a' }}>
            Bảng Vàng Thành Tích
          </Title>
          <Text type="secondary" style={{ fontSize: 15 }}>
            Kết quả thực tế của học viên sau khi hoàn thành lộ trình đào tạo tại ECMS
          </Text>
        </div>

        <Row gutter={[20, 20]}>
          {ACHIEVEMENTS.map((item) => {
            const matchedCourse = findMatchedCourse(item.courseKeyword);
            const courseTitle = matchedCourse?.title || item.fallbackCourseTitle;

            return (
              <Col xs={24} md={12} key={item.id}>
                <Card
                  hoverable
                  onClick={() => {
                    if (matchedCourse) navigate(`/courses/${matchedCourse.id}`);
                  }}
                  style={{
                    borderRadius: 18,
                    overflow: 'hidden',
                    border: '1px solid #fde68a',
                    background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 48%, #ffffff 100%)',
                    height: '100%',
                  }}
                  styles={{ body: { padding: 24 } }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
                    {/* Left: Student Info & Sub-scores */}
                    <div style={{ flex: 1 }}>
                      <Tag color="amber" style={{ fontWeight: 800, marginBottom: 10, border: 'none', background: '#f59e0b', color: '#fff' }}>
                        VINH DANH HỌC VIÊN
                      </Tag>
                      <Title level={4} style={{ margin: '0 0 12px', color: '#0f172a', fontWeight: 800 }}>
                        {item.studentName}
                      </Title>

                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 14 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#92400e', letterSpacing: '0.05em' }}>
                          {item.overallLabel}
                        </span>
                        <span style={{ fontSize: 38, fontWeight: 900, color: '#d97706', lineHeight: 1 }}>
                          {item.overallScore}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                        {item.subScores.map((s) => (
                          <div
                            key={s.label}
                            style={{
                              background: 'rgba(255, 255, 255, 0.85)',
                              border: '1px solid #fde68a',
                              borderRadius: 8,
                              padding: '4px 10px',
                            }}
                          >
                            <Text style={{ fontSize: 11, color: '#64748b', fontWeight: 700, display: 'block' }}>
                              {s.label}
                            </Text>
                            <Text strong style={{ fontSize: 14, color: '#0f172a' }}>
                              {s.score}
                            </Text>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Right: Stylized Avatar + Trophy Badge (Replacing human photo) */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                      <div style={{ position: 'relative' }}>
                        <Avatar
                          size={86}
                          style={{
                            background: item.avatarBg,
                            fontSize: 28,
                            fontWeight: 800,
                            boxShadow: '0 10px 20px -6px rgba(37, 99, 235, 0.35)',
                            border: '3px solid #ffffff',
                          }}
                        >
                          {item.initials}
                        </Avatar>
                        <div
                          style={{
                            position: 'absolute',
                            bottom: -4,
                            right: -4,
                            width: 30,
                            height: 30,
                            borderRadius: '50%',
                            background: '#f59e0b',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: '2px solid #ffffff',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                          }}
                        >
                          <TrophyOutlined style={{ fontSize: 14 }} />
                        </div>
                      </div>
                      <Tag color="blue" style={{ margin: 0, fontWeight: 700, borderRadius: 999 }}>
                        {item.categoryLabel}
                      </Tag>
                    </div>
                  </div>

                  {/* Footer: Linked Course from real data */}
                  <div
                    style={{
                      marginTop: 18,
                      paddingTop: 12,
                      borderTop: '1px dashed #fcd34d',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text style={{ fontSize: 13, color: '#1d4ed8', fontWeight: 600 }}>
                      <BookOutlined style={{ marginRight: 6 }} />
                      {courseTitle}
                    </Text>
                    {matchedCourse && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Xem khóa học →
                      </Text>
                    )}
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      </div>

      {/* PHẦN 2: TÂM TÌNH HỌC VIÊN / REVIEW HỌC VIÊN */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)',
          borderRadius: 24,
          padding: '44px 28px',
          color: '#ffffff',
          boxShadow: '0 18px 36px -18px rgba(37, 99, 235, 0.45)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <Tag
            style={{
              background: 'rgba(255,255,255,0.18)',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.35)',
              borderRadius: 999,
              padding: '4px 14px',
              fontWeight: 700,
              marginBottom: 10,
            }}
            icon={<MessageOutlined />}
          >
            REVIEW HỌC VIÊN THỰC TẾ
          </Tag>
          <Title level={2} style={{ margin: '0 0 8px', color: '#ffffff' }}>
            Tâm Tình Học Viên Dành Cho ECMS
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 15 }}>
            Những chia sẻ chân thật từ học viên đã trải nghiệm và chinh phục mục tiêu cùng ECMS
          </Text>
        </div>

        <Row gutter={[18, 18]}>
          {REVIEWS.map((rev) => {
            const matchedCourse = findMatchedCourse(rev.courseKeyword);
            const courseTitle = matchedCourse?.title || rev.fallbackCourseTitle;

            return (
              <Col xs={24} sm={12} lg={6} key={rev.id}>
                <Card
                  style={{
                    borderRadius: 18,
                    height: '100%',
                    border: 'none',
                    boxShadow: '0 12px 24px -10px rgba(15, 23, 42, 0.25)',
                  }}
                  styles={{
                    body: {
                      padding: 20,
                      display: 'flex',
                      flexDirection: 'column',
                      height: '100%',
                    },
                  }}
                >
                  {/* Header: Avatar + Name + Date */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                    <Avatar
                      size={44}
                      style={{
                        background: rev.avatarBg,
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      {rev.initials}
                    </Avatar>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <Text strong style={{ fontSize: 14, color: '#0f172a' }} ellipsis>
                          {rev.studentName}
                        </Text>
                        <CheckCircleFilled style={{ color: '#2563eb', fontSize: 13 }} />
                      </div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {rev.date}
                      </Text>
                    </div>
                  </div>

                  {/* Rating & Achievement Pill */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 6 }}>
                    <Rate
                      disabled
                      defaultValue={rev.rating}
                      character={<StarFilled style={{ fontSize: 13 }} />}
                      style={{ color: '#f59e0b' }}
                    />
                    <Tag color="blue" style={{ margin: 0, fontSize: 11, fontWeight: 700, borderRadius: 6 }}>
                      {rev.achievementBadge}
                    </Tag>
                  </div>

                  {/* Review Quote */}
                  <Paragraph
                    style={{
                      fontSize: 13.5,
                      color: '#334155',
                      lineHeight: 1.6,
                      flex: 1,
                      marginBottom: 14,
                    }}
                  >
                    “{rev.content}”
                  </Paragraph>

                  {/* Course Link */}
                  <div
                    style={{
                      paddingTop: 10,
                      borderTop: '1px solid #f1f5f9',
                      cursor: matchedCourse ? 'pointer' : 'default',
                    }}
                    onClick={() => {
                      if (matchedCourse) navigate(`/courses/${matchedCourse.id}`);
                    }}
                  >
                    <Text style={{ fontSize: 12, color: '#2563eb', fontWeight: 600 }} ellipsis>
                      <BookOutlined style={{ marginRight: 6 }} />
                      {courseTitle}
                    </Text>
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      </div>

      {/* PHẦN 3: CÂU CHUYỆN HỌC VIÊN (CUỐI TRANG) */}
      <div style={{ marginTop: 40 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <Title level={2} style={{ margin: '0 0 8px', color: '#0f172a' }}>
            Câu Chuyện Học Viên
          </Title>
          <Text type="secondary" style={{ fontSize: 15 }}>
            Hoạt động ngoại khóa, kỳ thi thử định kỳ và hành trình đồng hành cùng học viên tại ECMS
          </Text>
        </div>

        <Row gutter={[20, 20]}>
          {STUDENT_STORIES.map((story) => {
            return (
              <Col xs={24} md={8} key={story.id}>
                <Card
                  hoverable
                  onClick={() => navigate(`/reviews/stories/${story.id}`)}
                  style={{
                    borderRadius: 18,
                    overflow: 'hidden',
                    border: '1px solid #e2e8f0',
                    height: '100%',
                  }}
                  styles={{ body: { padding: 0, display: 'flex', flexDirection: 'column', height: '100%' } }}
                >
                  {/* Stylized Banner replacing human photo */}
                  <div
                    style={{
                      background: story.gradient,
                      height: 150,
                      padding: 20,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      color: '#ffffff',
                    }}
                  >
                    <Tag
                      style={{
                        alignSelf: 'flex-start',
                        background: 'rgba(255,255,255,0.2)',
                        color: '#ffffff',
                        border: '1px solid rgba(255,255,255,0.35)',
                        borderRadius: 999,
                        fontWeight: 700,
                        fontSize: 11,
                      }}
                    >
                      <CalendarOutlined style={{ marginRight: 5 }} />
                      {story.badge}
                    </Tag>
                    <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.3 }}>
                      ECMS ENGLISH CENTER
                    </div>
                  </div>

                  <div style={{ padding: 20, display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <Title level={5} style={{ margin: '0 0 10px', color: '#0f172a', fontWeight: 800, lineHeight: 1.4 }}>
                      {story.title}
                    </Title>
                    <Paragraph style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.6, flex: 1, marginBottom: 14 }}>
                      {story.desc}
                    </Paragraph>
                    <Text style={{ color: '#2563eb', fontWeight: 700, fontSize: 13 }}>
                      Xem thêm <RightOutlined style={{ fontSize: 11 }} />
                    </Text>
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      </div>
    </section>
  );
}
