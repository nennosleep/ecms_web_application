import { useState } from 'react';
import { Card, Input, Button, Typography, Tag, Empty, Spin, Space, Alert } from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { leadApi } from '@/services/api/leads';
import type { PublicStatusLookupResponse } from '@/services/types/lead';
import { formatDate } from '@/utils/format';
import { useTranslation } from '@/hooks/useTranslation';

const { Title, Paragraph, Text } = Typography;

interface StatusLookupSectionProps {
  onRegisterClick?: () => void;
}

export default function StatusLookupSection({ onRegisterClick }: StatusLookupSectionProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [leads, setLeads] = useState<PublicStatusLookupResponse['leads']>([]);
  const [students, setStudents] = useState<PublicStatusLookupResponse['students']>([]);

  const handleSearch = async () => {
    const raw = query.trim();
    if (!raw) {
      toast.error(t('lookup.queryRequired', 'Vui lòng nhập Email hoặc Số điện thoại để tra cứu'));
      return;
    }

    setLoading(true);
    setSearched(true);
    setLeads([]);
    setStudents([]);
    try {
      const result = await leadApi.lookupPublicStatus(raw);
      setLeads(result?.leads ?? []);
      setStudents(result?.students ?? []);

      if ((result?.leads?.length ?? 0) === 0 && (result?.students?.length ?? 0) === 0) {
        toast(t('lookup.notFoundToast', 'Không tìm thấy hồ sơ nào khớp với thông tin'), { icon: '🔍' });
      }
    } catch (err) {
      console.error('Lỗi khi tra cứu:', err);
      toast.error(t('lookup.error', 'Không thể tra cứu thông tin lúc này. Vui lòng thử lại sau.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="lookup-card">
      <div className="lookup-head">
        <div className="lookup-head-copy">
          <Title level={3} className="lookup-title">
            {t('lookup.title', 'Tra cứu hồ sơ tư vấn & tình trạng học viên')}
          </Title>
          <Paragraph type="secondary" className="lookup-lead">
            {t('lookup.description', 'Nhập số điện thoại hoặc email đã đăng ký để kiểm tra tiến độ tư vấn khóa học, lịch kiểm tra trình độ hoặc trạng thái kích hoạt tài khoản học viên.')}
          </Paragraph>
        </div>
      </div>

      <div className="lookup-search">
        <Space.Compact style={{ width: '100%' }}>
          <Input
            size="large"
            className="lookup-input"
            prefix={<SearchOutlined className="lookup-search-icon" />}
            placeholder={t('lookup.placeholder', 'Nhập số điện thoại hoặc email (vd: 0912345678 hoặc email@example.com)')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onPressEnter={handleSearch}
            allowClear
          />
          <Button
            type="primary"
            size="large"
            loading={loading}
            onClick={handleSearch}
            className="lookup-submit"
          >
            {t('lookup.submit', 'Tra cứu')}
          </Button>
        </Space.Compact>

      </div>

      {loading && (
        <div className="lookup-loading">
          <Spin size="large" />
          <Paragraph type="secondary">{t('lookup.loading', 'Đang tìm kiếm hồ sơ trong hệ thống...')}</Paragraph>
        </div>
      )}

      {!loading && searched && (
        <div className="lookup-results">
          {/* Kết quả là Học viên chính thức (Student) */}
          {students.length > 0 && (
            <div className="lookup-group">
              <Title level={4} className="lookup-group-title lookup-group-title--student">
                <CheckCircleOutlined /> {t('lookup.student', 'Hồ sơ học viên chính thức')}
              </Title>

              {students.map((student) => (
                <Card key={student.id} className="lookup-result lookup-result--student">
                  <div className="lookup-result-row">
                    <div className="lookup-result-main">
                      <Space size={8} wrap>
                        <Title level={5} className="lookup-name">
                          {student.fullName}
                        </Title>
                        <Tag color="purple" className="lookup-tag">
                          {t('lookup.studentCode', 'Mã học viên:')} {student.studentCode}
                        </Tag>
                        <Tag
                          className="lookup-tag"
                          color={student.status === 'ACTIVE' ? 'success' : 'default'}
                        >
                          {student.status === 'ACTIVE' ? t('lookup.active', 'Đang hoạt động') : t('lookup.inactive', 'Tạm dừng/Đã nghỉ')}
                        </Tag>
                      </Space>
                      <Paragraph type="secondary" className="lookup-time">
                        {t('lookup.joined', 'Ngày gia nhập:')} {formatDate(student.createdAt)}
                      </Paragraph>
                    </div>

                    <Button
                      type="primary"
                      className="lookup-action lookup-action--student"
                      onClick={() => student.hasAccount ? navigate('/login') : onRegisterClick?.()}
                    >
                      {student.hasAccount
                        ? t('lookup.login', 'Đăng nhập cổng học tập')
                        : t('lookup.register', 'Đăng ký nhận tư vấn ngay')}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Kết quả là Khách tiềm năng (Lead) */}
          {leads.length > 0 && (
            <div className="lookup-group">
              <Title level={4} className="lookup-group-title lookup-group-title--lead">
                <ClockCircleOutlined /> {t('lookup.lead', 'Hồ sơ đăng ký tư vấn (khách tiềm năng)')}
              </Title>

              {leads.map((lead) => (
                <Card key={lead.id} className="lookup-result lookup-result--lead">
                  <div className="lookup-result-row">
                    <div className="lookup-result-main">
                      <Space size={8} wrap>
                        <Title level={5} className="lookup-name">
                          {lead.fullName}
                        </Title>
                        <Tag color="blue" className="lookup-tag">
                          {t('lookup.leadCode', 'Mã hồ sơ:')} #{lead.id}
                        </Tag>
                        {lead.status === 'NEW' ? (
                          <Tag color="orange" icon={<ClockCircleOutlined />}>
                            {t('lookup.pending', 'Chờ tư vấn viên liên hệ')}
                          </Tag>
                        ) : (
                          <Tag color="green" icon={<CheckCircleOutlined />}>
                            {t('lookup.consulted', 'Đã tư vấn')}
                          </Tag>
                        )}
                      </Space>
                      <Paragraph type="secondary" className="lookup-time">
                        {t('lookup.registered', 'Đăng ký lúc:')} {formatDate(lead.createdAt)}
                      </Paragraph>
                    </div>

                    <div className="lookup-alert">
                      {lead.status === 'NEW' ? (
                        <Alert
                          message={t('lookup.processing', 'Đang xử lý trong 24h')}
                          description={t('lookup.processingDescription', 'Tư vấn viên sẽ gọi điện hỗ trợ bạn trong khung giờ hành chính.')}
                          type="info"
                          showIcon
                        />
                      ) : (
                        <Alert
                          message={t('lookup.consulted', 'Đã tư vấn')}
                          type="success"
                          showIcon
                        />
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Trường hợp không tìm thấy */}
          {students.length === 0 && leads.length === 0 && (
            <Empty
              className="lookup-empty"
              description={
                <div className="lookup-empty-copy">
                  <Text strong className="lookup-empty-title">
                    {t('lookup.notFound', 'Chưa tìm thấy hồ sơ đăng ký nào khớp với')} "{query}"
                  </Text>
                  <Paragraph type="secondary">
                    {t('lookup.notFoundDescription', 'Bạn có thể kiểm tra lại số điện thoại/email hoặc đăng ký nhận tư vấn lộ trình học mới ngay bây giờ.')}
                  </Paragraph>
                  {onRegisterClick && (
                    <Button type="primary" onClick={onRegisterClick}>
                      {t('lookup.register', 'Đăng ký nhận tư vấn ngay')}
                    </Button>
                  )}
                </div>
              }
            />
          )}
        </div>
      )}
    </Card>
  );
}
