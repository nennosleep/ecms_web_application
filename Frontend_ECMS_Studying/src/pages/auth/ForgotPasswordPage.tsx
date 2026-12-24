import { useState, useEffect } from 'react';
import { Button, Card, Form, Input, Typography, Alert, Steps, Result, Space } from 'antd';
import { MailOutlined, LockOutlined, KeyOutlined, ArrowLeftOutlined, RedoOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authApi } from '@/services/api/auth';
import { forgotPasswordSchema, resetPasswordSchema } from '@/utils/validators';
import { useTranslation } from '@/hooks/useTranslation';

const { Title, Text, Paragraph } = Typography;

const RESEND_COOLDOWN_SECONDS = 60;

const maskEmail = (email: string) => {
  if (!email || !email.includes('@')) return email;
  const [name, domain] = email.split('@');
  if (name.length <= 2) return `${name[0]}*@${domain}`;
  return `${name.slice(0, 2)}***${name.slice(-1)}@${domain}`;
};

const ForgotPasswordPage = () => {
  const navigate = useNavigate();
  const { isEn } = useTranslation();
  const copy = (vi: string, en: string) => isEn ? en : vi;
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dữ liệu qua các bước
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');

  // Đếm ngược thời gian gửi lại OTP
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  // Bước 1: Gửi mã OTP đến email
  const handleSendOtp = async (values: { email: string }) => {
    setLoading(true);
    setError(null);
    try {
      const parsed = forgotPasswordSchema.safeParse(values);
      if (!parsed.success) {
        setError(copy(parsed.error.issues[0].message, 'Please check the email address and try again.'));
        return;
      }
      const cleanEmail = values.email.trim().toLowerCase();
      await authApi.forgotPassword({ email: cleanEmail });
      setEmail(cleanEmail);
      setCountdown(RESEND_COOLDOWN_SECONDS);
      toast.success(copy('Mã OTP đã được gửi đến email của bạn', 'An OTP has been sent to your email'));
      setCurrentStep(1);
    } catch {
      setError(copy('Không thể gửi mã OTP. Vui lòng kiểm tra lại email.', 'Could not send the OTP. Please check the email address and try again.'));
    } finally {
      setLoading(false);
    }
  };

  // Gửi lại mã OTP
  const handleResendOtp = async () => {
    if (countdown > 0 || !email) return;
    setLoading(true);
    setError(null);
    try {
      await authApi.forgotPassword({ email });
      setCountdown(RESEND_COOLDOWN_SECONDS);
      toast.success(copy('Đã gửi lại mã OTP mới', 'A new OTP has been sent'));
    } catch {
      setError(copy('Chưa thể gửi lại mã OTP. Vui lòng thử lại sau.', 'Could not resend the OTP. Please try again later.'));
    } finally {
      setLoading(false);
    }
  };

  // Bước 2: Xác thực mã OTP
  const handleVerifyOtp = async (values: { otp: string }) => {
    setLoading(true);
    setError(null);
    try {
      const cleanOtp = values.otp ? values.otp.trim() : '';
      if (!cleanOtp || cleanOtp.length !== 6) {
        setError(copy('Mã OTP phải gồm đúng 6 chữ số', 'The OTP must contain exactly 6 digits'));
        return;
      }
      const token = await authApi.verifyOtp({ email, otp: cleanOtp });
      setResetToken(token);
      toast.success(copy('Xác minh OTP thành công!', 'OTP verified successfully!'));
      setCurrentStep(2);
    } catch {
      setError(copy('Mã OTP không chính xác hoặc đã hết hạn.', 'The OTP is invalid or has expired.'));
    } finally {
      setLoading(false);
    }
  };

  // Bước 3: Đặt lại mật khẩu mới
  const handleResetPassword = async (values: { newPassword: string; confirmPassword: string }) => {
    setLoading(true);
    setError(null);
    try {
      const parsed = resetPasswordSchema.safeParse({
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      if (!parsed.success) {
        setError(copy(parsed.error.issues[0].message, 'Please check the new password and confirmation.'));
        return;
      }

      await authApi.resetPassword({
        resetToken,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });

      toast.success(copy('Đặt lại mật khẩu thành công!', 'Password reset successfully!'));
      setCurrentStep(3);
    } catch {
      setError(copy('Không thể đặt lại mật khẩu. Vui lòng thử lại.', 'Could not reset your password. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        padding: 24,
        position: 'relative',
      }}
    >
      <Button
        type="text"
        icon={<ArrowLeftOutlined />}
        onClick={() => navigate('/')}
        style={{
          position: 'absolute',
          top: 24,
          left: 24,
          color: '#ffffff',
          fontSize: 14,
          fontWeight: 600,
          background: 'rgba(255, 255, 255, 0.18)',
          backdropFilter: 'blur(8px)',
          borderRadius: 8,
          padding: '6px 14px',
          height: 38,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
        }}
      >
        {copy('Quay lại trang chủ', 'Back to home')}
      </Button>
      <Card
        style={{
          width: '100%',
          maxWidth: 480,
          borderRadius: 12,
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Title level={3} style={{ marginBottom: 4 }}>
            {copy('Quên mật khẩu', 'Forgot password')}
          </Title>
          <Text type="secondary">{copy('Khôi phục quyền truy cập Cổng học tập', 'Restore access to your learning portal')}</Text>
        </div>

        <Steps
          current={currentStep}
          size="small"
          style={{ marginBottom: 28 }}
          items={[
            { title: 'Email' },
            { title: copy('Nhập OTP', 'Enter OTP') },
            { title: copy('Mật khẩu mới', 'New password') },
          ]}
        />

        {error && (
          <Alert
            type="error"
            message={error}
            showIcon
            closable
            onClose={() => setError(null)}
            style={{ marginBottom: 18 }}
          />
        )}

        {/* ── BƯỚC 1: NHẬP EMAIL ── */}
        {currentStep === 0 && (
          <Form layout="vertical" onFinish={handleSendOtp} size="large">
            <Paragraph style={{ color: '#64748b', fontSize: 13, marginBottom: 16 }}>
              {copy('Nhập địa chỉ email liên kết với tài khoản học viên của bạn để nhận mã OTP xác thực (6 số).', 'Enter the email linked to your student account to receive a 6-digit verification code.')}
            </Paragraph>

            <Form.Item
              name="email"
              rules={[
                { required: true, message: copy('Vui lòng nhập email', 'Please enter your email') },
                { type: 'email', message: copy('Email không hợp lệ', 'Please enter a valid email') },
              ]}
            >
              <Input
                prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
                placeholder={copy('Địa chỉ email đã đăng ký', 'Registered email address')}
                autoFocus
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 12 }}>
              <Button type="primary" htmlType="submit" loading={loading} block>
                {copy('Gửi mã OTP', 'Send OTP')}
              </Button>
            </Form.Item>

            <div style={{ textAlign: 'center' }}>
              <Link to="/login">
                <Text type="secondary" style={{ fontSize: 13, color: '#1677ff' }}>
                  <ArrowLeftOutlined style={{ marginRight: 6 }} /> {copy('Về trang đăng nhập', 'Back to login')}
                </Text>
              </Link>
            </div>
          </Form>
        )}

        {/* ── BƯỚC 2: XÁC THỰC MÃ OTP ── */}
        {currentStep === 1 && (
          <Form layout="vertical" onFinish={handleVerifyOtp} size="large">
            <Paragraph style={{ color: '#475569', fontSize: 13, marginBottom: 16 }}>
              {copy('Mã OTP 6 số đã được gửi tới', 'A 6-digit OTP was sent to')} <strong>{maskEmail(email)}</strong>. {copy('Mã có hiệu lực trong 5 phút.', 'It expires in 5 minutes.')}
            </Paragraph>

            <Form.Item
              name="otp"
              rules={[
                { required: true, message: copy('Vui lòng nhập mã OTP', 'Please enter the OTP') },
                { len: 6, message: copy('Mã OTP gồm đúng 6 chữ số', 'The OTP must contain exactly 6 digits') },
              ]}
            >
              <Input
                prefix={<KeyOutlined style={{ color: '#94a3b8' }} />}
                placeholder={copy('Nhập 6 chữ số OTP', 'Enter the 6-digit OTP')}
                maxLength={6}
                autoFocus
                style={{
                  fontSize: 20,
                  letterSpacing: 6,
                  textAlign: 'center',
                  fontWeight: 600,
                }}
              />
            </Form.Item>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <Button
                type="link"
                size="small"
                onClick={() => {
                  setError(null);
                  setCurrentStep(0);
                }}
                style={{ padding: 0, fontSize: 12.5 }}
              >
                {copy('← Đổi email khác', '← Use a different email')}
              </Button>

              {countdown > 0 ? (
                <Text type="secondary" style={{ fontSize: 12.5 }}>
                  {copy('Gửi lại sau', 'Resend in')} <strong style={{ color: '#1677ff' }}>{countdown}s</strong>
                </Text>
              ) : (
                <Button
                  type="link"
                  size="small"
                  icon={<RedoOutlined />}
                  onClick={handleResendOtp}
                  loading={loading}
                  style={{ padding: 0, fontSize: 12.5 }}
                >
                  {copy('Gửi lại mã OTP', 'Resend OTP')}
                </Button>
              )}
            </div>

            <Form.Item style={{ marginBottom: 12 }}>
              <Button type="primary" htmlType="submit" loading={loading} block>
                {copy('Xác nhận mã OTP', 'Verify OTP')}
              </Button>
            </Form.Item>
          </Form>
        )}

        {/* ── BƯỚC 3: ĐẶT LẠI MẬT KHẨU ── */}
        {currentStep === 2 && (
          <Form layout="vertical" onFinish={handleResetPassword} size="large">
            <Paragraph style={{ color: '#475569', fontSize: 13, marginBottom: 16 }}>
              {copy('Vui lòng thiết lập mật khẩu mới (tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số).', 'Set a new password (at least 8 characters, including uppercase, lowercase, and a number).')}
            </Paragraph>

            <Form.Item
              name="newPassword"
              label={copy('Mật khẩu mới', 'New password')}
              rules={[
                { required: true, message: copy('Vui lòng nhập mật khẩu mới', 'Please enter a new password') },
                { min: 8, message: copy('Mật khẩu tối thiểu 8 ký tự', 'Password must be at least 8 characters') },
              ]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                placeholder={copy('Nhập mật khẩu mới', 'Enter a new password')}
                autoFocus
              />
            </Form.Item>

            <Form.Item
              name="confirmPassword"
              label={copy('Xác nhận mật khẩu mới', 'Confirm new password')}
              dependencies={['newPassword']}
              rules={[
                { required: true, message: copy('Vui lòng xác nhận mật khẩu mới', 'Please confirm your new password') },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('newPassword') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error(copy('Mật khẩu xác nhận không khớp', 'Passwords do not match')));
                  },
                }),
              ]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                placeholder={copy('Nhập lại mật khẩu mới', 'Re-enter your new password')}
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0 }}>
              <Button type="primary" htmlType="submit" loading={loading} block>
                {copy('Đặt lại mật khẩu', 'Reset password')}
              </Button>
            </Form.Item>
          </Form>
        )}

        {/* ── BƯỚC 4: THÀNH CÔNG ── */}
        {currentStep === 3 && (
          <Result
            status="success"
            title={copy('Đặt lại mật khẩu thành công!', 'Password reset successfully!')}
            subTitle={copy('Mật khẩu tài khoản của bạn đã được cập nhật thành công. Vui lòng đăng nhập với mật khẩu mới.', 'Your password has been updated. Please log in with your new password.')}
            extra={
              <Space direction="vertical" style={{ width: '100%' }}>
                <Button type="primary" size="large" onClick={() => navigate('/login')} block>
                  {copy('Đăng nhập ngay', 'Log in now')}
                </Button>
              </Space>
            }
          />
        )}
      </Card>
    </div>
  );
};

export default ForgotPasswordPage;
