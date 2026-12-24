import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Col, Result, Row, Space, Tag, Typography } from 'antd';
import {
  ArrowLeftOutlined,
  BookOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  RightOutlined,
} from '@ant-design/icons';
import { STUDENT_STORIES } from '@/data/studentStories';
import { courseApi } from '@/services/api/course';
import type { CourseResponse } from '@/services/types/course';

const { Title, Text, Paragraph } = Typography;

export default function StoryDetailPage() {
  const { storyId } = useParams<{ storyId: string }>();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseResponse[]>([]);

  const story = STUDENT_STORIES.find((item) => item.id === storyId);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    let active = true;
    courseApi
      .search({ status: 'PUBLISHED', size: 50 })
      .then((res) => {
        if (active && res?.content) setCourses(res.content);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [storyId]);

  if (!story) {
    return (
      <div style={{ maxWidth: 900, margin: '48px auto', padding: '0 16px' }}>
        <Result
          status="404"
          title="Không tìm thấy bài viết"
          subTitle="Câu chuyện học viên bạn đang tìm không tồn tại hoặc đã được chuyển."
          extra={
            <Button type="primary" onClick={() => navigate('/reviews')}>
              Quay lại Điểm và review
            </Button>
          }
        />
      </div>
    );
  }

  const matchedCourse = courses.find(
    (c) =>
      c.title?.toLowerCase().includes(story.courseKeyword.toLowerCase()) ||
      c.categoryName?.toLowerCase().includes(story.courseKeyword.toLowerCase()),
  );

  const otherStories = STUDENT_STORIES.filter((s) => s.id !== story.id);

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', padding: '24px 16px 64px' }}>
      <Button
        type="text"
        icon={<ArrowLeftOutlined />}
        onClick={() => navigate('/reviews')}
        style={{ marginBottom: 16, fontWeight: 600, color: '#334155', paddingLeft: 0 }}
      >
        Quay lại Điểm và review
      </Button>

      {/* Banner */}
      <div
        style={{
          background: story.gradient,
          borderRadius: 24,
          padding: '40px 32px',
          color: '#ffffff',
          marginBottom: 28,
          boxShadow: '0 16px 34px -18px rgba(15, 23, 42, 0.35)',
        }}
      >
        <Space size={10} wrap style={{ marginBottom: 14 }}>
          <Tag
            style={{
              background: 'rgba(255,255,255,0.2)',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.35)',
              borderRadius: 999,
              fontWeight: 700,
              padding: '3px 12px',
            }}
          >
            <CalendarOutlined style={{ marginRight: 6 }} />
            {story.badge}
          </Tag>
          <Text style={{ color: 'rgba(255,255,255,0.9)', fontWeight: 600 }}>
            {story.date}
          </Text>
        </Space>

        <Title level={1} style={{ color: '#ffffff', margin: '0 0 12px', fontSize: 28, lineHeight: 1.35 }}>
          {story.title}
        </Title>
        <Paragraph style={{ color: 'rgba(255,255,255,0.92)', fontSize: 16, margin: 0, maxWidth: 780 }}>
          {story.desc}
        </Paragraph>
      </div>

      {/* Main Content */}
      <Row gutter={[24, 24]}>
        <Col xs={24} lg={16}>
          <Card style={{ borderRadius: 20, border: '1px solid #e2e8f0' }} styles={{ body: { padding: 28 } }}>
            {story.sections.map((sec) => (
              <div key={sec.heading} style={{ marginBottom: 24 }}>
                <Title level={4} style={{ color: '#0f172a', marginBottom: 8 }}>
                  {sec.heading}
                </Title>
                <Paragraph style={{ fontSize: 15, lineHeight: 1.75, color: '#334155', margin: 0 }}>
                  {sec.body}
                </Paragraph>
              </div>
            ))}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card
            title={<span style={{ fontWeight: 700 }}>Điểm nổi bật</span>}
            style={{ borderRadius: 20, border: '1px solid #e2e8f0', marginBottom: 20 }}
          >
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              {story.highlights.map((hl) => (
                <div key={hl} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <CheckCircleFilled style={{ color: '#10b981', fontSize: 16, marginTop: 3 }} />
                  <Text style={{ color: '#334155', fontSize: 14 }}>{hl}</Text>
                </div>
              ))}
            </Space>
          </Card>

          <Card
            style={{
              borderRadius: 20,
              border: '1px solid #bfdbfe',
              background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)',
            }}
          >
            <Title level={5} style={{ marginTop: 0, color: '#0f172a' }}>
              Khóa học liên quan
            </Title>
            <Paragraph style={{ fontSize: 13.5, color: '#475569', marginBottom: 16 }}>
              {matchedCourse
                ? `Tìm hiểu lộ trình chi tiết của khóa "${matchedCourse.title}" đang mở tuyển sinh tại ECMS.`
                : 'Khám phá các khóa học đang mở tuyển sinh tại ECMS để bắt đầu lộ trình của bạn.'}
            </Paragraph>
            <Button
              type="primary"
              block
              icon={<BookOutlined />}
              onClick={() => navigate(matchedCourse ? `/courses/${matchedCourse.id}` : '/courses')}
              style={{ borderRadius: 10, fontWeight: 700, height: 42 }}
            >
              {matchedCourse ? 'Xem khóa học ngay' : 'Xem danh sách khóa học'}
            </Button>
          </Card>
        </Col>
      </Row>

      {/* Other Stories */}
      <div style={{ marginTop: 40 }}>
        <Title level={4} style={{ marginBottom: 16, color: '#0f172a' }}>
          Câu chuyện khác
        </Title>
        <Row gutter={[16, 16]}>
          {otherStories.map((other) => (
            <Col xs={24} md={12} key={other.id}>
              <Card
                hoverable
                onClick={() => navigate(`/reviews/stories/${other.id}`)}
                style={{ borderRadius: 16, border: '1px solid #e2e8f0' }}
              >
                <Tag color="blue" style={{ marginBottom: 8, fontWeight: 700 }}>
                  {other.badge}
                </Tag>
                <Title level={5} style={{ margin: '0 0 8px', color: '#0f172a' }}>
                  {other.title}
                </Title>
                <Text style={{ color: '#2563eb', fontWeight: 700, fontSize: 13 }}>
                  Xem thêm <RightOutlined style={{ fontSize: 11 }} />
                </Text>
              </Card>
            </Col>
          ))}
        </Row>
      </div>
    </div>
  );
}
