import { useEffect } from 'react';
import { Card, Collapse, Typography } from 'antd';
import {
  CheckCircleFilled,
  ClockCircleOutlined,
  EnvironmentOutlined,
  BookOutlined,
  MailOutlined,
  PhoneOutlined,
  SendOutlined,
  StarFilled,
} from '@ant-design/icons';
import LeadRegistrationForm from '@/components/lead/LeadRegistrationForm';
import StudyMascot from '@/components/landing/StudyMascot';
import { useTranslation } from '@/hooks/useTranslation';
import heroImg from '@/assets/hero-contact.svg';

const { Title, Paragraph, Text } = Typography;

const tickerItems = [
  'Phản hồi trong 24h',
  'Tư vấn lộ trình miễn phí',
  'Kiểm tra đầu vào miễn phí',
  'Hotline 1900 8888',
  'Bảo mật thông tin',
];
const tickerItemsEn = [
  'Response within 24 hours',
  'Free learning roadmap consultation',
  'Free placement test',
  'Hotline 1900 8888',
  'Your information stays private',
];

const channels = [
  {
    tone: '',
    icon: <PhoneOutlined />,
    title: 'Hotline tư vấn',
    value: '1900 8888 - 028 1234 5678',
    note: 'Hỗ trợ nhanh về khóa học và học phí',
  },
  {
    tone: 'lp-channel--sun',
    icon: <MailOutlined />,
    title: 'Email học vụ',
    value: 'contact@ecms.edu.vn',
    note: 'Phản hồi trong giờ làm việc',
  },
  {
    tone: 'lp-channel--sky',
    icon: <EnvironmentOutlined />,
    title: 'Cơ sở chính',
    value: 'Q9, TP.HCM',
    note: 'Ghé trực tiếp để được tư vấn 1-1',
  },
  {
    tone: 'lp-channel--mint',
    icon: <ClockCircleOutlined />,
    title: 'Giờ làm việc',
    value: 'T2 - T7: 8:00 - 21:00',
    note: 'Chủ nhật: 8:00 - 17:30',
  },
];
const channelsEn = [
  { title: 'Consultation hotline', value: '1900 8888 - 028 1234 5678', note: 'Quick help with courses and tuition' },
  { title: 'Academic support email', value: 'contact@ecms.edu.vn', note: 'Replies during business hours' },
  { title: 'Main campus', value: 'District 9, Ho Chi Minh City', note: 'Visit us for one-on-one advice' },
  { title: 'Opening hours', value: 'Mon - Sat: 8:00 AM - 9:00 PM', note: 'Sunday: 8:00 AM - 5:30 PM' },
];

const promises = [
  'Được xếp lịch kiểm tra trình độ đầu vào miễn phí.',
  'Nhận lộ trình học phù hợp với mục tiêu và thời gian.',
  'Được tư vấn gói học, học phí và ưu đãi hiện hành.',
  'Hỗ trợ chọn khóa học phù hợp với lịch và hình thức học.',
];
const promisesEn = [
  'Book a free placement test.',
  'Get a learning roadmap tailored to your goals and schedule.',
  'Learn about plans, tuition, and current offers.',
  'Find a course that fits your schedule and preferred format.',
];

const faqs = [
  {
    key: '1',
    label: 'Cần chuẩn bị gì trước khi được tư vấn?',
    children:
      'Bạn chỉ cần chia sẻ mục tiêu học, thời gian dự kiến và trình độ hiện tại nếu có. Nếu chưa rõ trình độ, ECMS sẽ hướng dẫn làm bài kiểm tra đầu vào miễn phí.',
  },
  {
    key: '2',
    label: 'Bao lâu ECMS liên hệ lại?',
    children:
      'Thông thường tư vấn viên liên hệ trong vòng 24 giờ làm việc. Nếu cần hỗ trợ gấp, bạn có thể gọi trực tiếp hotline.',
  },
  {
    key: '3',
    label: 'Thông tin cá nhân có được bảo mật?',
    children:
      'ECMS cam kết bảo mật thông tin và chỉ sử dụng cho mục đích tư vấn, chăm sóc học vụ theo yêu cầu của bạn.',
  },
];
const faqsEn = [
  { key: '1', label: 'What should I prepare for a consultation?', children: 'Just share your learning goals, expected schedule, and current level if you know it. If not, ECMS can guide you through a free placement test.' },
  { key: '2', label: 'How soon will ECMS get back to me?', children: 'An advisor usually responds within one business day. If you need help sooner, call our hotline.' },
  { key: '3', label: 'Will my personal information stay private?', children: 'ECMS keeps your information confidential and uses it only to provide the consultation and academic support you request.' },
];

export default function ContactPage() {
  const { isEn } = useTranslation();
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const elements = document.querySelectorAll<HTMLElement>('.lp-reveal');
    const observer = new IntersectionObserver(
      (entries, current) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            current.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="lp-page">
      <section className="lp-hero lp-hero--contact">
        <div className="lp-hero-frame-ornaments" aria-hidden="true">
          <span className="lp-frame-ornament lp-frame-ornament--northwest"><StarFilled /></span>
          <span className="lp-frame-ornament lp-frame-ornament--northeast"><MailOutlined /></span>
          <span className="lp-frame-ornament lp-frame-ornament--southwest"><BookOutlined /></span>
          <span className="lp-frame-ornament lp-frame-ornament--southeast"><CheckCircleFilled /></span>
        </div>
        <div className="lp-hero-inner">
          <div className="lp-hero-copy">
            <Title className="lp-hero-title">
              {isEn ? 'Need advice?' : 'Cần tư vấn?'}
              <br />
              <span className="lp-highlight">{isEn ? 'We are here to help.' : 'Chúng tôi ở đây.'}</span>
            </Title>
            <Paragraph className="lp-hero-lead">
              {isEn ? 'Whether you are choosing a course, need a placement test, or want academic support, just call or send us a message—ECMS is here for you.' : 'Dù bạn đang phân vân chọn khóa học, cần kiểm tra đầu vào hay muốn hỗ trợ học vụ, chỉ cần một cuộc gọi hoặc một dòng tin nhắn — ECMS sẽ đồng hành cùng bạn.'}
            </Paragraph>
            <div className="lp-hero-actions">
              <a href="tel:19008888" className="ant-btn ant-btn-primary ant-btn-lg lp-btn-primary">
                <PhoneOutlined /> <span>{isEn ? 'Call 1900 8888' : 'Gọi 1900 8888'}</span>
              </a>
              <a href="mailto:contact@ecms.edu.vn" className="ant-btn ant-btn-lg lp-btn-ghost">
                <MailOutlined /> <span>{isEn ? 'Email us' : 'Gửi email'}</span>
              </a>
            </div>
          </div>

          <div className="lp-hero-art" aria-hidden="true">
            <div className="lp-mascot">
              <StudyMascot className="lp-mascot-svg" bubbleText="HI!" />
            </div>
            <div className="lp-art-card lp-art-photo">
              <img src={heroImg} alt="" />
            </div>
            <div className="lp-art-card lp-art-note">
              <strong>24h</strong>
              <span>{isEn ? 'We respond to consultation requests during business hours.' : 'Phản hồi yêu cầu tư vấn trong giờ làm việc.'}</span>
            </div>
            <div className="lp-art-card lp-art-chip">
              <PhoneOutlined /> {isEn ? 'Connect directly with an ECMS advisor' : 'Kết nối trực tiếp với tư vấn viên ECMS'}
            </div>
            <div className="lp-art-sticker">
              <b>{isEn ? 'LEARNER' : 'HỖ TRỢ'}</b>
              {isEn ? 'SUPPORT' : 'HỌC VỤ'}
              <br />
              24/7
            </div>
          </div>
        </div>
      </section>

      <div className="lp-ticker" aria-hidden="true">
        <div className="lp-ticker-track">
          {[0, 1].map((group) => (
            <div className="lp-ticker-group" key={group}>
              {(isEn ? tickerItemsEn : tickerItems).map((item) => (
                <span className="lp-ticker-item" key={`${group}-${item}`}>
                  <span className="lp-ticker-star">✦</span>
                  {item}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <main className="lp-shell">
        <section className="lp-section lp-reveal">
          <div className="lp-section-head">
            <div>
              <Title level={2} className="lp-section-title">{isEn ? 'Choose the easiest way to reach us' : 'Chọn cách kết nối thuận tiện nhất'}</Title>
              <Paragraph className="lp-section-desc">
                {isEn ? 'Call, email, or visit our center—the ECMS team is ready to help.' : 'Gọi điện, gửi email hoặc ghé trực tiếp trung tâm — đội ngũ ECMS luôn sẵn sàng hỗ trợ.'}
              </Paragraph>
            </div>
          </div>
          <div className="lp-channels">
            {(isEn ? channelsEn : channels).map((channel, index) => (
              <article className={`lp-channel lp-card ${channels[index].tone}`} key={channel.title}>
                <span className="lp-channel-icon">{channels[index].icon}</span>
                <Text className="lp-channel-title">{channel.title}</Text>
                <Text className="lp-channel-value">{channel.value}</Text>
                <Text className="lp-channel-note">{channel.note}</Text>
              </article>
            ))}
          </div>
        </section>

        <section className="lp-section lp-reveal">
          <div className="lp-section-head">
            <div>
              <Title level={2} className="lp-section-title">{isEn ? 'Request a consultation & placement test' : 'Đăng ký tư vấn & kiểm tra đầu vào'}</Title>
              <Paragraph className="lp-section-desc">
                {isEn ? 'Your details will be sent directly to the ECMS advising team.' : 'Thông tin bạn gửi sẽ được tiếp nhận trực tiếp vào hệ thống tư vấn viên ECMS.'}
              </Paragraph>
            </div>
          </div>

          <div className="lp-contact-grid">
            <Card className="lp-card lp-form-card">
              <div className="lp-form-header">
                <Title level={3} className="lp-form-title">{isEn ? 'Leave your details and we will be in touch' : 'Để lại thông tin, chúng tôi sẽ tư vấn cho bạn'}</Title>
                <Paragraph className="lp-form-desc">
                  {isEn ? 'Tell us about your goals and schedule, and we will contact you with tailored advice.' : 'Chia sẻ mục tiêu và thời gian học — chúng tôi sẽ liên hệ để tư vấn cụ thể.'}
                </Paragraph>
              </div>
              <LeadRegistrationForm />
            </Card>

            <div className="lp-side-stack">
              <div className="lp-card lp-side-card">
                <Title level={4} style={{ marginTop: 0, marginBottom: 18 }}>{isEn ? 'Why reach out early?' : 'Vì sao nên liên hệ sớm?'}</Title>
                <ul className="lp-promise-list">
                  {(isEn ? promisesEn : promises).map((item) => (
                    <li key={item}>
                      <CheckCircleFilled />
                      <Text>{item}</Text>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lp-card lp-side-card">
                <div className="lp-map" aria-hidden="true">
                  <div className="lp-map-road" />
                  <div className="lp-map-pin"><EnvironmentOutlined /></div>
                  <div className="lp-map-label">
                    ECMS Campus
                    <span>{isEn ? 'District 9, Ho Chi Minh City' : 'Q9, TP.HCM'}</span>
                  </div>
                </div>
                <Title level={4} style={{ marginTop: 0, marginBottom: 8 }}>{isEn ? 'Visit the ECMS center' : 'Ghé trung tâm ECMS'}</Title>
                <Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 14 }}>
                  {isEn ? 'Visit us for one-on-one advice, a tour of our facilities, and help with your placement test.' : 'Đến trực tiếp để được tư vấn 1-1, tham quan cơ sở và hướng dẫn kiểm tra đầu vào.'}
                </Paragraph>
              </div>

              <div className="lp-card lp-side-card">
                <Title level={4} style={{ marginTop: 0, marginBottom: 8 }}>{isEn ? 'Quick questions' : 'Câu hỏi nhanh'}</Title>
                <Collapse items={isEn ? faqsEn : faqs} ghost className="lp-mini-faq" expandIconPlacement="end" />
              </div>
            </div>
          </div>
        </section>
      </main>

      <section className="lp-bottom-cta">
        <div className="lp-bottom-cta-inner">
          <div>
            <Title level={2} className="lp-bottom-title">{isEn ? 'Need help now?' : 'Bạn cần tư vấn ngay?'}</Title>
            <Paragraph className="lp-bottom-desc">
              {isEn ? 'Call 1900 8888 or email contact@ecms.edu.vn for direct help with courses, schedules, and tuition.' : 'Gọi hotline 1900 8888 hoặc gửi email contact@ecms.edu.vn để được hỗ trợ trực tiếp về khóa học, lịch học và học phí.'}
            </Paragraph>
          </div>
          <div className="lp-bottom-actions">
            <a href="tel:19008888" className="ant-btn ant-btn-primary ant-btn-lg lp-btn-primary">
              <PhoneOutlined /> <span>{isEn ? 'Call now' : 'Gọi ngay'}</span>
            </a>
            <a href="mailto:contact@ecms.edu.vn" className="ant-btn ant-btn-lg lp-btn-ghost">
              <SendOutlined /> <span>{isEn ? 'Send an email' : 'Gửi email'}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
