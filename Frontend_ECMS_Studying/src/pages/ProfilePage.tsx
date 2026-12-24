import { useCallback, useEffect, useState } from 'react';
import {
  Card,
  Col,
  Form,
  Input,
  Button,
  Modal,
  Row,
  Space,
  Avatar,
  Typography,
  Tag,
  Table,
  Empty,
  Spin,
  Alert,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  UserOutlined,
  LockOutlined,
  SaveOutlined,
  MailOutlined,
  PhoneOutlined,
  HomeOutlined,
  CalendarOutlined,
  IdcardOutlined,
  TeamOutlined,
  BookOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import { authApi } from '@/services/api/auth';
import { studentApi } from '@/services/api/students';
import { useAuth } from '@/hooks/useAuth';
import { ROLE_LABEL } from '@/constants/roles';
import type { UpdateProfileRequest, ChangePasswordRequest } from '@/services/types/user';
import type { StudentDetail, Guardian, AcademicHistory } from '@/services/types/student';

const { Title, Text } = Typography;

const ProfilePage = () => {
  const { user, setUser } = useAuth();
  const [profileForm] = Form.useForm<UpdateProfileRequest>();
  const [passwordForm] = Form.useForm<ChangePasswordRequest>();
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const [studentDetail, setStudentDetail] = useState<StudentDetail | null>(null);
  const [loadingStudent, setLoadingStudent] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);

  const isStudent = user?.roleCode === 'STUDENT';
  const accountId = user?.accountId;

  useEffect(() => {
    if (!user) return;
    profileForm.setFieldsValue({
      fullName: user.fullName,
      phone: user.phone,
      address: user.address,
      avatarUrl: user.avatarUrl,
    });
  }, [user, profileForm]);

  const fetchStudentProfile = useCallback(async () => {
    if (!accountId || !isStudent) return;
    setLoadingStudent(true);
    setStudentError(null);
    try {
      const detail = await studentApi.getMyDetail();
      setStudentDetail(detail);
    } catch (err) {
      try {
        const basic = await studentApi.getByAccountId(accountId);
        setStudentDetail({
          ...basic,
          guardians: [],
          academicHistories: [],
          statusLogs: [],
        });
      } catch (fallbackErr) {
        const e = (fallbackErr || err) as { message?: string };
        setStudentError(e?.message || 'Không thể tải thông tin học viên');
      }
    } finally {
      setLoadingStudent(false);
    }
  }, [accountId, isStudent]);

  useEffect(() => {
    if (isStudent && accountId) {
      void fetchStudentProfile();
    } else {
      setStudentDetail(null);
      setStudentError(null);
    }
  }, [isStudent, accountId, fetchStudentProfile]);

  const handleUpdateProfile = async (values: UpdateProfileRequest) => {
    setLoadingProfile(true);
    try {
      const updated = await authApi.updateProfile(values);
      setUser(updated);
      toast.success('Cập nhật thông tin thành công');
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Cập nhật thất bại');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleClosePasswordModal = () => {
    setPasswordModalOpen(false);
    passwordForm.resetFields();
  };

  const handleChangePassword = async (values: ChangePasswordRequest) => {
    if (values.newPassword !== values.confirmPassword) {
      message.error('Mật khẩu xác nhận không khớp');
      return;
    }
    setLoadingPassword(true);
    try {
      await authApi.changePassword(values);
      toast.success('Đổi mật khẩu thành công. Vui lòng đăng nhập lại.');
      handleClosePasswordModal();
      setTimeout(() => {
        window.location.href = '/login';
      }, 2000);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Đổi mật khẩu thất bại');
    } finally {
      setLoadingPassword(false);
    }
  };

  const guardianColumns: ColumnsType<Guardian> = [
    { title: 'Họ tên', dataIndex: 'fullName', key: 'fullName' },
    { title: 'Quan hệ', dataIndex: 'relationship', key: 'relationship' },
    { title: 'SĐT', dataIndex: 'phone', key: 'phone' },
    { title: 'Email', dataIndex: 'email', key: 'email', render: (v?: string) => v || '—' },
  ];

  const historyColumns: ColumnsType<AcademicHistory> = [
    { title: 'Khóa học', dataIndex: 'courseId', key: 'courseId', render: (v?: number) => v ?? '—' },
    { title: 'Lớp', dataIndex: 'classId', key: 'classId', render: (v?: number) => v ?? '—' },
    { title: 'Điểm', dataIndex: 'finalGrade', key: 'finalGrade', render: (v?: number) => v ?? '—' },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v?: string) => (v ? new Date(v).toLocaleDateString('vi-VN') : '—'),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Hồ sơ cá nhân"
        subtitle="Quản lý thông tin tài khoản, hồ sơ học viên và bảo mật"
      />

      {/* Header tóm tắt + nút Đổi mật khẩu */}
      <Card styles={{ body: { padding: '20px 24px' } }} style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <Space size={16} align="center" wrap>
            <Avatar
              size={64}
              src={user?.avatarUrl || undefined}
              icon={!user?.avatarUrl ? <UserOutlined /> : undefined}
              style={{ backgroundColor: '#1677ff', flexShrink: 0 }}
            />
            <div>
              <Space size={8} align="center" wrap>
                <Title level={4} style={{ margin: 0 }}>
                  {user?.fullName || 'Chưa cập nhật'}
                </Title>
                <Tag color="blue" style={{ marginInlineEnd: 0 }}>
                  {user?.roleCode ? ROLE_LABEL[user.roleCode] : ''}
                </Tag>
                {isStudent && studentDetail?.studentCode && (
                  <Tag color="geekblue" style={{ marginInlineEnd: 0 }}>
                    {studentDetail.studentCode}
                  </Tag>
                )}
                {isStudent && studentDetail?.status && (
                  <Tag
                    color={studentDetail.status === 'ACTIVE' ? 'success' : 'default'}
                    style={{ marginInlineEnd: 0 }}
                  >
                    {studentDetail.status === 'ACTIVE' ? 'Đang học' : 'Ngừng hoạt động'}
                  </Tag>
                )}
              </Space>

              <Space size={16} wrap style={{ marginTop: 6 }}>
                <Text type="secondary">
                  <MailOutlined style={{ marginRight: 6 }} />
                  {user?.email}
                </Text>
                {isStudent && studentDetail?.dateOfBirth && (
                  <Text type="secondary">
                    <CalendarOutlined style={{ marginRight: 6 }} />
                    {new Date(studentDetail.dateOfBirth).toLocaleDateString('vi-VN')}
                  </Text>
                )}
              </Space>
            </div>
          </Space>

          <Button
            icon={<LockOutlined />}
            onClick={() => setPasswordModalOpen(true)}
          >
            Đổi mật khẩu
          </Button>
        </div>
      </Card>

      {/* Form Thông tin cá nhân gọn 2x2 */}
      <Card
        size="small"
        title={
          <Space>
            <UserOutlined />
            <span>Thông tin cá nhân</span>
          </Space>
        }
        style={{ marginBottom: isStudent ? 16 : 0 }}
        styles={{ body: { padding: '20px 24px 8px' } }}
      >
        <Form
          form={profileForm}
          layout="vertical"
          initialValues={{
            fullName: user?.fullName,
            phone: user?.phone,
            address: user?.address,
            avatarUrl: user?.avatarUrl,
          }}
          onFinish={handleUpdateProfile}
        >
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="fullName"
                label="Họ và tên"
                rules={[
                  { required: true, message: 'Vui lòng nhập họ tên' },
                  { max: 150, message: 'Tối đa 150 ký tự' },
                ]}
              >
                <Input prefix={<UserOutlined />} placeholder="Nguyễn Văn A" />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="phone"
                label="Số điện thoại"
                rules={[
                  { pattern: /^\d{10,11}$/, message: 'SĐT phải 10-11 chữ số' },
                ]}
              >
                <Input prefix={<PhoneOutlined />} placeholder="0901234567" />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="address"
                label="Địa chỉ"
                rules={[{ max: 255, message: 'Tối đa 255 ký tự' }]}
              >
                <Input prefix={<HomeOutlined />} placeholder="Hà Nội" />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="avatarUrl"
                label="URL ảnh đại diện"
                rules={[{ max: 500, message: 'Tối đa 500 ký tự' }]}
              >
                <Input placeholder="https://..." />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item style={{ marginBottom: 12 }}>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={loadingProfile}
            >
              Lưu thay đổi
            </Button>
          </Form.Item>
        </Form>
      </Card>

      {/* Hồ sơ học viên: Người giám hộ & Lịch sử học tập */}
      {isStudent && (
        <Card
          size="small"
          title={
            <Space>
              <IdcardOutlined />
              <span>Hồ sơ học viên</span>
            </Space>
          }
          styles={{ body: { padding: '20px 24px' } }}
        >
          {loadingStudent ? (
            <div style={{ padding: '20px 0', textAlign: 'center' }}>
              <Spin />
            </div>
          ) : studentError ? (
            <Alert
              type="warning"
              showIcon
              message={studentError}
              action={
                <Button
                  size="small"
                  icon={<ReloadOutlined />}
                  onClick={() => void fetchStudentProfile()}
                >
                  Thử lại
                </Button>
              }
            />
          ) : !studentDetail ? (
            <Empty description="Chưa có hồ sơ học viên gắn với tài khoản này" />
          ) : (
            <Row gutter={[20, 20]}>
              <Col xs={24} xl={12}>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>
                  <TeamOutlined style={{ marginRight: 6 }} />
                  Người giám hộ
                </Text>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  scroll={{ x: 'max-content' }}
                  dataSource={studentDetail.guardians || []}
                  columns={guardianColumns}
                  locale={{ emptyText: 'Chưa có thông tin người giám hộ' }}
                />
              </Col>

              <Col xs={24} xl={12}>
                <Text strong style={{ display: 'block', marginBottom: 8 }}>
                  <BookOutlined style={{ marginRight: 6 }} />
                  Lịch sử học tập
                </Text>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  scroll={{ x: 'max-content' }}
                  dataSource={studentDetail.academicHistories || []}
                  columns={historyColumns}
                  locale={{ emptyText: 'Chưa có lịch sử học tập' }}
                />
              </Col>
            </Row>
          )}
        </Card>
      )}

      {/* Modal Đổi mật khẩu */}
      <Modal
        title={
          <Space>
            <LockOutlined />
            <span>Đổi mật khẩu</span>
          </Space>
        }
        open={passwordModalOpen}
        onCancel={handleClosePasswordModal}
        footer={null}
        destroyOnHidden
        width={440}
      >
        <Form
          form={passwordForm}
          layout="vertical"
          onFinish={handleChangePassword}
          style={{ marginTop: 12 }}
        >
          <Form.Item
            name="oldPassword"
            label="Mật khẩu hiện tại"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu cũ' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="••••••" />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới' },
              { min: 6, message: 'Ít nhất 6 ký tự' },
              { max: 100, message: 'Tối đa 100 ký tự' },
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="••••••" />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Xác nhận mật khẩu mới"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận mật khẩu' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Mật khẩu xác nhận không khớp'));
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="••••••" />
          </Form.Item>

          <Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 16 }}>
            Sau khi đổi mật khẩu, bạn sẽ bị đăng xuất khỏi tất cả thiết bị.
          </Text>

          <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
            <Button onClick={handleClosePasswordModal}>Hủy</Button>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={loadingPassword}
              danger
            >
              Đổi mật khẩu
            </Button>
          </Space>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default ProfilePage;