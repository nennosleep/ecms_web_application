// src/pages/student/StudentFaceEnrollPage.tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Card, Button, Typography, Descriptions, Tag, Alert, Space, Spin,
} from 'antd';
import {
  CameraOutlined, UserOutlined, CheckCircleOutlined,
  SafetyOutlined, InfoCircleOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import {
  StudentFaceEnrollModal,
  type EnrollStudentInfo,
} from '@/components/ai/StudentFaceEnrollModal';
import type { AiEnrollResponse } from '@/services/types/face';
import { useAuth } from '@/hooks/useAuth';
import { studentApi } from '@/services/api/students';
import type { Student } from '@/services/types/student';

const { Title, Text, Paragraph } = Typography;

const STORAGE_KEY_PREFIX = 'face_enrolled_';

interface StudentInfo {
  studentId: number | null;
  studentCode: string | null;
  fullName: string | null;
  email: string | null;
  accountId: number | null;
}

const resolveIsStudent = (isStudent: unknown, roleCode?: string): boolean => {
  if (roleCode === 'STUDENT') return true;
  if (typeof isStudent === 'function') {
    try {
      return Boolean((isStudent as () => unknown)());
    } catch {
      return false;
    }
  }
  return Boolean(isStudent);
};

const StudentFaceEnrollPage = () => {
  const navigate = useNavigate();
  const { user, isStudent, isAuthenticated, isLoading } = useAuth();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [result, setResult] = useState<AiEnrollResponse | null>(null);
  const [studentProfile, setStudentProfile] = useState<Student | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const isStudentFlag = resolveIsStudent(isStudent, user?.roleCode);
  const accountId = user?.accountId;

  const fetchStudentProfile = useCallback(async () => {
    if (!accountId || !isStudentFlag) return;
    setLoadingProfile(true);
    setProfileError(null);

    try {
      // Giống ProfilePage: ưu tiên /me/detail (hoặc /me), fallback theo accountId
      const detail = await studentApi.getMyDetail();
      setStudentProfile(detail);
    } catch (err) {
      try {
        const basic = await studentApi.getByAccountId(accountId);
        setStudentProfile(basic);
      } catch (fallbackErr) {
        const e = (fallbackErr || err) as { message?: string };
        setProfileError(e?.message || 'Không thể tải thông tin học viên');
      }
    } finally {
      setLoadingProfile(false);
    }
  }, [accountId, isStudentFlag]);

  useEffect(() => {
    if (isStudentFlag && accountId) {
      void fetchStudentProfile();
    } else {
      setStudentProfile(null);
      setProfileError(null);
    }
  }, [isStudentFlag, accountId, fetchStudentProfile]);

  const studentInfo: StudentInfo | null = useMemo(() => {
    if (!user) return null;
    if (studentProfile) {
      return {
        studentId: studentProfile.id,
        studentCode: studentProfile.studentCode ?? null,
        fullName: studentProfile.fullName ?? user.fullName ?? null,
        email: studentProfile.email ?? user.email ?? null,
        accountId: studentProfile.userId ?? accountId ?? null,
      };
    }
    return {
      studentId: null,
      studentCode: null,
      fullName: user.fullName ?? null,
      email: user.email ?? null,
      accountId: accountId ?? null,
    };
  }, [user, studentProfile, accountId]);

  useEffect(() => {
    if (!studentInfo?.studentId) return;
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${studentInfo.studentId}`);
      if (raw) setResult(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, [studentInfo?.studentId]);

  if (isLoading) {
    return (
      <PageContainer>
        <PageHeader title="Đăng ký khuôn mặt" backButton backTo="/student/dashboard" />
        <Card loading />
      </PageContainer>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <PageContainer>
        <PageHeader title="Đăng ký khuôn mặt" backButton backTo="/student/dashboard" />
        <Alert
          type="warning"
          showIcon
          message="Bạn cần đăng nhập để sử dụng tính năng này"
          action={<Button type="primary" onClick={() => navigate('/login')}>Đăng nhập</Button>}
        />
      </PageContainer>
    );
  }

  if (!isStudentFlag) {
    return (
      <PageContainer>
        <PageHeader title="Đăng ký khuôn mặt" backButton backTo="/student/dashboard" />
        <Alert
          type="error"
          showIcon
          message="Tính năng này chỉ dành cho học viên"
          description="Tài khoản của bạn không phải là học viên. Vui lòng liên hệ trung tâm để được hỗ trợ."
        />
      </PageContainer>
    );
  }

  if (loadingProfile && !studentInfo?.studentId) {
    return (
      <PageContainer>
        <PageHeader title="Đăng ký khuôn mặt" backButton backTo="/student/dashboard" />
        <Card>
          <div className="text-center py-12">
            <Spin size="large" />
            <div className="mt-4 text-slate-500 text-[13.5px]">
              Đang tự động tải thông tin học viên...
            </div>
          </div>
        </Card>
      </PageContainer>
    );
  }

  if (!studentInfo || !studentInfo.studentId) {
    return (
      <PageContainer>
        <PageHeader title="Đăng ký khuôn mặt" backButton backTo="/student/dashboard" />
        <Alert
          type="warning"
          showIcon
          message="Không tìm thấy thông tin học viên"
          description={
            profileError ||
            'Tài khoản của bạn chưa được liên kết với hồ sơ học viên trong hệ thống. Vui lòng liên hệ trung tâm.'
          }
          action={
            <Button icon={<ReloadOutlined />} onClick={() => void fetchStudentProfile()}>
              Thử lại
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const enrollStudent: EnrollStudentInfo = {
    id: Number(studentInfo.studentId),
    studentCode: studentInfo.studentCode ?? undefined,
    fullName: studentInfo.fullName ?? undefined,
  };

  const handleOpenModal = () => setIsModalOpen(true);

  const handleSuccess = (res: AiEnrollResponse) => {
    setResult(res);
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${studentInfo.studentId}`, JSON.stringify(res));
    } catch {
      /* ignore */
    }
    toast.success('Đăng ký khuôn mặt thành công!');
  };

  const hasEnrolled = Boolean(result);

  return (
    <PageContainer>
      <PageHeader
        title="Đăng ký khuôn mặt"
        subtitle="Đăng ký ảnh chân dung của bạn để sử dụng tính năng điểm danh bằng khuôn mặt"
        backButton
        backTo="/student/dashboard"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1 space-y-4">
          <Card
            title={
              <span className="flex items-center gap-2">
                <UserOutlined className="text-blue-600" />
                Thông tin học viên (tự động)
              </span>
            }
          >
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Student ID">
                <Tag color="blue">#{studentInfo.studentId}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Mã học viên">
                <Text strong>{studentInfo.studentCode || '—'}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Họ và tên">
                <Text strong>{studentInfo.fullName || '—'}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Email">
                <Text>{studentInfo.email || '—'}</Text>
              </Descriptions.Item>
            </Descriptions>

            <Alert
              className="mt-4"
              type="info"
              showIcon
              icon={<InfoCircleOutlined />}
              message="ID, mã và họ tên đã được tự động điền từ hồ sơ học viên của bạn."
            />
          </Card>

          <Card
            title={
              <span className="flex items-center gap-2">
                <SafetyOutlined className="text-emerald-600" />
                Hướng dẫn đăng ký
              </span>
            }
          >
            <ol className="list-decimal list-inside space-y-2 text-[13.5px] text-slate-700">
              <li>Chuẩn bị ảnh chân dung rõ mặt, ánh sáng tốt, không bị mờ.</li>
              <li>Ảnh chỉ chứa <b>1 khuôn mặt</b>, không đeo khẩu trang / kính che mặt.</li>
              <li>Nhấn nút <b>"Đăng ký khuôn mặt"</b> và tải ảnh lên.</li>
              <li>Hệ thống sẽ xác thực và lưu mẫu khuôn mặt của bạn.</li>
              <li>Bạn có thể đăng ký lại bất cứ lúc nào để cập nhật ảnh mới.</li>
            </ol>
          </Card>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <Card>
            <div className="text-center py-8">
              <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-indigo-50 mb-4">
                <CameraOutlined className="text-4xl text-indigo-600" />
              </div>
              <Title level={4} className="!mb-2">
                {hasEnrolled ? 'Bạn đã đăng ký khuôn mặt' : 'Sẵn sàng đăng ký khuôn mặt'}
              </Title>
              <Paragraph type="secondary" className="!mb-0">
                {hasEnrolled
                  ? 'Bạn có thể đăng ký lại với ảnh mới hơn nếu muốn cập nhật mẫu khuôn mặt.'
                  : 'Nhấn nút bên dưới để mở hộp thoại tải ảnh và đăng ký khuôn mặt.'}
              </Paragraph>

              <Space size={12} className="mt-6">
                <Button
                  type="primary"
                  size="large"
                  icon={<CameraOutlined />}
                  onClick={handleOpenModal}
                >
                  {hasEnrolled ? 'Đăng ký lại khuôn mặt' : 'Đăng ký khuôn mặt'}
                </Button>
              </Space>
            </div>
          </Card>

          {result && (
            <Card
              title={
                <span className="flex items-center gap-2 text-emerald-700">
                  <CheckCircleOutlined />
                  Đăng ký thành công
                </span>
              }
            >
              <Descriptions column={2} size="small" bordered>
                <Descriptions.Item label="Profile ID">
                  <Tag color="blue">#{result.profileId}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Sample ID">
                  <Tag color="green">#{result.sampleId}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Mã học viên">
                  <Text strong>{result.studentCode}</Text>
                </Descriptions.Item>
                <Descriptions.Item label="Student ID">
                  {result.externalStudentId}
                </Descriptions.Item>
                <Descriptions.Item label="Độ tin cậy phát hiện" span={2}>
                  <Tag color="green">{(result.detScore * 100).toFixed(2)}%</Tag>
                </Descriptions.Item>
              </Descriptions>

              <Alert
                className="mt-4"
                type="success"
                showIcon
                message="Khuôn mặt của bạn đã được lưu vào hệ thống"
                description="Bạn có thể sử dụng tính năng điểm danh bằng khuôn mặt trong các buổi học sắp tới."
              />
            </Card>
          )}
        </div>
      </div>

      <StudentFaceEnrollModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        student={enrollStudent}
        onSuccess={handleSuccess}
      />
    </PageContainer>
  );
};

export default StudentFaceEnrollPage;