import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Form, Input, Spin } from 'antd';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  BankOutlined,
  BookOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CopyOutlined,
  CreditCardOutlined,
  FileTextOutlined,
  GlobalOutlined,
  HomeOutlined,
  MailOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  UserOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import { courseApi } from '@/services/api/course';
import { enrollmentApi } from '@/services/api/enrollment';
import { leadApi } from '@/services/api/leads';
import {
  LAST_ONLINE_PAYMENT_INVOICE_KEY,
  LAST_ONLINE_PAYMENT_TOKEN_KEY,
  publicTuitionApi,
  tuitionApi,
} from '@/services/api/tuition';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import type { AppAxiosError } from '@/services/api/axiosConfig';
import type { CourseDetailResponse } from '@/services/types/course';
import MoneyDisplay from '@/components/common/MoneyDisplay';
import {
  normalizeEmail,
  normalizePhone,
  VIETNAMESE_PHONE_REGEX,
  EMAIL_REGEX,
} from '@/utils/leadValidators';

import './online-checkout.css';

type PurchaseStatus = 'CHECKING' | 'AVAILABLE' | 'OWNED' | 'IN_PROGRESS';

interface CheckoutFormValues {
  fullName: string;
  email: string;
  phone: string;
  paymentMethod: 'VNPAY' | 'BANK_TRANSFER' | 'AT_CENTER';
  note?: string;
}

interface CompletedOrderInfo {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  paymentMethod: 'VNPAY' | 'BANK_TRANSFER' | 'AT_CENTER';
  courseTitle: string;
  amount: number;
}

const DAY_LABELS_VI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const DAY_LABELS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const clock = (value?: string) => {
  if (!value) return '';
  const index = value.indexOf('T');
  const raw = index >= 0 ? value.slice(index + 1) : value;
  return raw.slice(0, 5);
};

export default function OnlineCheckoutPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const parsedCourseId = Number(courseId);
  const invalidCourseId = !Number.isInteger(parsedCourseId) || parsedCourseId <= 0;
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { t, isEn } = useTranslation();

  const copy = (vi: string, key: string) => t(key, vi);

  const [form] = Form.useForm<CheckoutFormValues>();
  const [course, setCourse] = useState<CourseDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loginRequired, setLoginRequired] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<CompletedOrderInfo | null>(null);
  const [enrollment, setEnrollment] = useState<{ courseId: number; status: PurchaseStatus } | null>(null);

  // Theo dõi phương thức thanh toán đang chọn để render nút bấm phù hợp
  const selectedPaymentMethod = Form.useWatch('paymentMethod', form) || 'VNPAY';

  // Tự động điền thông tin nếu người dùng đã đăng nhập tài khoản
  useEffect(() => {
    form.setFieldsValue({
      fullName: user?.fullName || '',
      email: user?.email || '',
      phone: user?.phone || '',
      paymentMethod: 'VNPAY',
    });
  }, [form, user]);

  // Reset paying state khi quay lại tab trình duyệt
  useEffect(() => {
    const resetPaying = () => setPaying(false);
    window.addEventListener('pageshow', resetPaying);
    window.addEventListener('focus', resetPaying);
    return () => {
      window.removeEventListener('pageshow', resetPaying);
      window.removeEventListener('focus', resetPaying);
    };
  }, []);

  // Tải chi tiết khóa học
  useEffect(() => {
    let active = true;
    if (invalidCourseId) return () => { active = false; };

    courseApi
      .getById(parsedCourseId)
      .then((result) => {
        if (active) setCourse(result);
      })
      .catch(() => {
        if (active) setError(t('checkout.loadError', 'Không tải được thông tin khóa học.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [invalidCourseId, parsedCourseId, t]);

  // Kiểm tra ghi danh để chặn mua lại ONLINE và khóa OFFLINE vẫn đang diễn ra.
  useEffect(() => {
    let active = true;
    if (!course || !isAuthenticated) return () => { active = false; };

    const currentCourseId = course.id;
    enrollmentApi.myEnrollments({ courseId: currentCourseId, page: 0, size: 50 })
      .then((res) => {
        if (!active) return;
        const alreadyEnrolled = (res.content ?? []).some(
          (item) => item.courseId === currentCourseId && item.status !== 'TERMINATED',
        );
        let status: PurchaseStatus = 'AVAILABLE';
        if (alreadyEnrolled) {
          status = course.courseType === 'ONLINE'
            ? 'OWNED'
            : course.status === 'FINISHED'
              ? 'AVAILABLE'
              : 'IN_PROGRESS';
        }
        setEnrollment({ courseId: currentCourseId, status });
      })
      .catch(() => {
        if (active) setEnrollment({ courseId: currentCourseId, status: 'AVAILABLE' });
      });

    return () => { active = false; };
  }, [course, isAuthenticated]);

  const purchaseStatus: PurchaseStatus = !course || !isAuthenticated
    ? 'AVAILABLE'
    : enrollment?.courseId === course.id
      ? enrollment.status
      : 'CHECKING';

  // Validator số điện thoại theo chuẩn FR_02
  const validatePhone = (_: unknown, value?: string) => {
    const trimmed = value ? value.trim() : '';
    if (!trimmed) {
      return Promise.reject(new Error(copy('Vui lòng nhập Số điện thoại liên hệ', 'checkout.phoneRequired')));
    }
    const cleaned = normalizePhone(trimmed);
    if (!VIETNAMESE_PHONE_REGEX.test(cleaned)) {
      return Promise.reject(new Error(copy('Số điện thoại không đúng định dạng (+84 hoặc 03x, 05x, 07x, 08x, 09x)', 'checkout.phoneInvalid')));
    }
    return Promise.resolve();
  };

  // Validator email theo chuẩn FR_02
  const validateEmail = (_: unknown, value?: string) => {
    const trimmed = value ? value.trim() : '';
    if (!trimmed) {
      return Promise.reject(new Error(copy('Vui lòng nhập Email để nhận hóa đơn và thông tin khóa học', 'checkout.emailRequired')));
    }
    const normalized = normalizeEmail(trimmed);
    if (!EMAIL_REGEX.test(normalized)) {
      return Promise.reject(new Error(copy('Email không đúng định dạng (vd: user@example.com)', 'checkout.emailInvalid')));
    }
    return Promise.resolve();
  };

  // Xử lý nộp đơn mua ngay & thanh toán
  const handleCheckoutSubmit = async (values: CheckoutFormValues) => {
    if (!course) return;
    if (course.courseType === 'OFFLINE' && values.paymentMethod !== 'VNPAY') {
      setError(copy('Khóa học OFFLINE hiện chỉ hỗ trợ thanh toán qua VNPAY.', 'checkout.offlineVnpayOnly'));
      return;
    }
    if (purchaseStatus === 'OWNED') {
      toast(copy('Bạn đã mua khóa học này.', 'checkout.alreadyOwnedToast'), { icon: '✅' });
      navigate(`/student/courses/${course.id}/learn`);
      return;
    }
    if (course.courseType === 'OFFLINE' && purchaseStatus === 'IN_PROGRESS') {
      toast(copy('Bạn đang trong thời gian học khóa này, chưa thể mua lại.', 'checkout.inProgressToast'), { icon: '⏳' });
      return;
    }
    if (purchaseStatus === 'CHECKING' && isAuthenticated) {
      toast(copy('Đang kiểm tra trạng thái ghi danh. Vui lòng thử lại sau giây lát.', 'checkout.checkingToast'));
      return;
    }

    const opensVnpayTab = values.paymentMethod === 'VNPAY' && course.price > 0 && !course.isFree;
    const paymentTab = opensVnpayTab ? window.open('about:blank', '_blank') : null;
    if (opensVnpayTab && !paymentTab) {
      setError(copy('Trình duyệt đã chặn tab thanh toán mới. Hãy cho phép mở cửa sổ bật lên rồi thử lại.', 'checkout.popupBlocked'));
      return;
    }
    if (paymentTab) paymentTab.opener = null;

    setPaying(true);
    setError(null);
    setLoginRequired(false);

    const cleanedEmail = normalizeEmail(values.email);
    const cleanedPhone = normalizePhone(values.phone);
    const courseTypeName = course.courseType === 'ONLINE' ? 'Trực tuyến (Online)' : 'Tại trung tâm (Offline)';

    let methodLabel = 'Cổng thanh toán VNPAY Online';
    if (values.paymentMethod === 'BANK_TRANSFER') methodLabel = 'Chuyển khoản ngân hàng trực tiếp';
    if (values.paymentMethod === 'AT_CENTER') methodLabel = 'Đăng ký & Thanh toán tại trung tâm';

    // ══════════════════════════════════════════════════════════════════════════
    // QUY TẮC BẮT BUỘC NGHIỆP VỤ: GHI DỮ LIỆU VÀO LEAD TRƯỚC TIÊN!
    // 1. Drop-off Recovery: Lưu thông tin ngay để nếu khách dừng ở VNPAY,
    //    tư vấn viên / tuyển sinh vẫn có Lead nóng để gọi điện hỗ trợ.
    // 2. Chuyển đổi Lead -> Student chuẩn chỉnh theo quy trình hệ thống.
    // ══════════════════════════════════════════════════════════════════════════
    try {
      await leadApi.register({
        fullName: values.fullName.trim(),
        email: cleanedEmail,
        phone: cleanedPhone,
        courseId: course.id,
        note: `[ĐĂNG KÝ MUA NGAY - CHỜ THANH TOÁN] Khóa: ${course.title} (${courseTypeName}) | Hình thức: ${methodLabel}${values.note ? ` | Ghi chú khách: ${values.note.trim()}` : ''
          }`,
      });
    } catch (leadErr) {
      console.warn('Lưu Lead trước khi thanh toán:', leadErr);
    }

    // XỬ LÝ THEO PHƯƠNG THỨC THANH TOÁN
    if (values.paymentMethod === 'VNPAY' && course.price > 0 && !course.isFree) {
      try {
        const contact = {
          payerName: values.fullName.trim(),
          payerEmail: cleanedEmail,
          payerPhone: cleanedPhone,
        };

        let paymentUrl = '';

        // ══════════════════════════════════════════════════════════════════════
        // GỌI VNPAY HIỆN TẠI CỦA HỆ THỐNG (tuitionApi)
        // ══════════════════════════════════════════════════════════════════════
        if (isAuthenticated) {
          // 1. Đã đăng nhập: dùng API chuẩn tuitionApi.createOnlineCheckout + createVnpayPayment
          const invoice = await tuitionApi.createOnlineCheckout(course.id, contact);

          if (invoice.status === 'PAID') {
            paymentTab?.close();
            toast.success(copy('Đăng ký khóa học thành công! Chúc bạn học tập tốt.', 'checkout.successToast'));
            navigate('/student/my-courses');
            return;
          }

          try {
            sessionStorage.setItem(LAST_ONLINE_PAYMENT_INVOICE_KEY, String(invoice.invoiceId));
          } catch {
            // Storage may be unavailable in private mode — the payment flow still works.
          }

          paymentUrl = await tuitionApi.createVnpayPayment(invoice.invoiceId);
        } else {
          // 2. Khách chưa đăng nhập: Thử gọi publicTuitionApi
          try {
            const checkout = await publicTuitionApi.createCheckout(course.id, contact);

            if (checkout.status === 'PAID') {
              paymentTab?.close();
              toast.success(copy('Đăng ký khóa học thành công! Chúc bạn học tập tốt.', 'checkout.successToast'));
              navigate('/student/my-courses');
              return;
            }

            try {
              sessionStorage.setItem(LAST_ONLINE_PAYMENT_INVOICE_KEY, String(checkout.invoiceId));
              if (checkout.paymentToken) {
                sessionStorage.setItem(LAST_ONLINE_PAYMENT_TOKEN_KEY, checkout.paymentToken);
              }
            } catch {
              // Storage may be unavailable in private mode — the payment flow still works.
            }

            if (checkout.paymentToken) {
              paymentUrl = await publicTuitionApi.createVnpayUrl(checkout.paymentToken);
            } else {
              paymentUrl = await tuitionApi.createVnpayPayment(checkout.invoiceId);
            }
          } catch (pubErr) {
            const err = pubErr as AppAxiosError;
            if (err.code === 'CHECKOUT_ACCOUNT_EXISTS') {
              setLoginRequired(true);
              setError(null);
              setPaying(false);
              paymentTab?.close();
              return;
            }
            // Thử gọi tuitionApi hiện tại của hệ thống
            const invoice = await tuitionApi.createOnlineCheckout(course.id, contact);
            paymentUrl = await tuitionApi.createVnpayPayment(invoice.invoiceId);
          }
        }

        if (paymentUrl) {
          if (!paymentTab || paymentTab.closed) {
            throw new Error(copy('Tab thanh toán VNPAY đã bị đóng trước khi chuyển hướng.', 'checkout.paymentTabClosed'));
          }
          paymentTab.location.replace(paymentUrl);
          return;
        }

        throw new Error(copy('Không thể khởi tạo đường dẫn thanh toán VNPAY', 'checkout.vnpayUrlError'));
      } catch (e) {
        const err = e as AppAxiosError;
        if (err.code === 'CHECKOUT_ACCOUNT_EXISTS') {
          setLoginRequired(true);
          setError(null);
          setPaying(false);
          paymentTab?.close();
          return;
        }

        paymentTab?.close();

        setError(copy('Không thể kết nối VNPAY. Vui lòng thử lại sau.', 'checkout.vnpayConnectError'));
        setPaying(false);
      }
    } else {
      paymentTab?.close();
      // Hình thức Chuyển khoản ngân hàng hoặc Đóng tiền tại quầy trung tâm
      setCompletedOrder({
        orderCode: `ECMS-${course.id}-${Date.now().toString().slice(-4)}`,
        customerName: values.fullName.trim(),
        customerPhone: cleanedPhone,
        customerEmail: cleanedEmail,
        paymentMethod: values.paymentMethod,
        courseTitle: course.title,
        amount: course.price,
      });
      setPaying(false);
    }
  };

  // Sao chép nội dung chuyển khoản nhanh
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(isEn ? `Copied ${label}!` : `Đã sao chép ${label}!`);
  };

  // Màn hình lỗi ID khóa học
  if (invalidCourseId) {
    return (
      <div className="ck-page">
        <div className="ck-shell ck-shell--narrow">
          <div className="ck-state">
            <span className="ck-state-icon is-error" aria-hidden="true">
              <FileTextOutlined />
            </span>
            <h1>{copy('Mã khóa học không hợp lệ', 'checkout.invalidIdTitle')}</h1>
            <p>{copy('Đường dẫn thanh toán không đúng. Hãy chọn khóa học từ danh mục để tiếp tục.', 'checkout.invalidIdDesc')}</p>
            <div className="ck-state-actions">
              <Button type="primary" onClick={() => navigate('/courses')}>
                {copy('Về danh sách khóa học', 'checkout.backToCourses')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Màn hình đang tải
  if (loading) {
    return (
      <div className="ck-page">
        <div className="ck-shell">
          <div className="ck-skeleton">
            <div className="ck-skeleton-bar" />
            <div className="ck-skeleton-head" />
            <div className="ck-skeleton-grid">
              <div className="ck-skeleton-panel" />
              <div className="ck-skeleton-panel ck-skeleton-panel--side" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Màn hình không tìm thấy khóa học
  if (!course) {
    return (
      <div className="ck-page">
        <div className="ck-shell ck-shell--narrow">
          <div className="ck-state">
            <span className="ck-state-icon is-error" aria-hidden="true">
              <BookOutlined />
            </span>
            <h1>{copy('Không thể mở thanh toán', 'checkout.notFoundTitle')}</h1>
            <p>{error || copy('Không tìm thấy thông tin khóa học.', 'checkout.notFoundDesc')}</p>
            <div className="ck-state-actions">
              <Button type="primary" onClick={() => navigate('/courses')}>
                {copy('Về danh sách khóa học', 'checkout.backToCourses')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isAuthenticated && purchaseStatus === 'CHECKING') {
    return (
      <div className="ck-page">
        <div className="ck-shell ck-shell--narrow">
          <div className="ck-state">
            <span className="ck-state-icon is-loading" aria-hidden="true">
              <Spin size="large" />
            </span>
            <h1>{copy('Đang kiểm tra trạng thái ghi danh...', 'checkout.checkingTitle')}</h1>
            <p>{copy('Quá trình này chỉ mất vài giây. Vui lòng không đóng trang.', 'checkout.checkingDesc')}</p>
          </div>
        </div>
      </div>
    );
  }

  if (course.courseType === 'ONLINE' && isAuthenticated && purchaseStatus === 'OWNED') {
    return (
      <div className="ck-page">
        <div className="ck-shell ck-shell--narrow">
          <div className="ck-state">
            <span className="ck-state-icon is-success" aria-hidden="true">
              <CheckCircleOutlined />
            </span>
            <h1>{copy('Bạn đã mua khóa học này', 'checkout.ownedTitle')}</h1>
            <p>{copy('Khóa học đã được ghi danh vào tài khoản của bạn. Bạn có thể vào học ngay.', 'checkout.ownedDesc')}</p>
            <div className="ck-state-actions">
              <Button type="primary" onClick={() => navigate(`/student/courses/${course.id}/learn`)}>
                {copy('Vào học ngay', 'checkout.startLearning')}
              </Button>
              <Button onClick={() => navigate('/student/my-courses')}>
                {copy('Khóa học của tôi', 'checkout.myCourses')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (course.courseType === 'OFFLINE' && isAuthenticated && purchaseStatus === 'IN_PROGRESS') {
    return (
      <div className="ck-page">
        <div className="ck-shell ck-shell--narrow">
          <div className="ck-state">
            <span className="ck-state-icon is-warning" aria-hidden="true">
              <ClockCircleOutlined />
            </span>
            <h1>{copy('Bạn đang trong thời gian khóa học', 'checkout.inProgressTitle')}</h1>
            <p>{copy('Bạn đã được ghi danh vào khóa OFFLINE này. Vui lòng hoàn thành khóa học trước khi mua lại.', 'checkout.inProgressDesc')}</p>
            <div className="ck-state-actions">
              <Button type="primary" onClick={() => navigate(`/courses/${course.id}`)}>
                {copy('Quay lại khóa học', 'checkout.backToCourse')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MÀN HÌNH ĐẶT CHỖ & MUA NGAY THÀNH CÔNG (CHO CHUYỂN KHOẢN HOẶC TẠI QUẦY)
  // ══════════════════════════════════════════════════════════════════════════
  if (completedOrder) {
    const isBank = completedOrder.paymentMethod === 'BANK_TRANSFER';
    const isCenter = completedOrder.paymentMethod === 'AT_CENTER';
    const orderMeta = [
      { label: copy('Họ và tên', 'checkout.customerName'), value: completedOrder.customerName },
      { label: copy('Số điện thoại', 'checkout.customerPhone'), value: completedOrder.customerPhone },
      { label: copy('Email nhận thông tin', 'checkout.customerEmail'), value: completedOrder.customerEmail },
    ];

    return (
      <div className="ck-page ck-page--success">
        <div className="ck-shell ck-shell--medium">
          <div className="ck-success">
            <div className="ck-success-head">
              <span className="ck-success-badge" aria-hidden="true">
                <CheckCircleFilled />
              </span>
              <span className="ck-success-kicker">{copy('Hoàn tất đăng ký', 'checkout.successKicker')}</span>
              <h1>{copy('Đăng ký khóa học thành công!', 'checkout.successTitle')}</h1>
              <p>
                {copy(
                  'Hệ thống ECMS đã ghi nhận đơn đăng ký mua ngay của bạn và tạo hồ sơ trên hệ thống.',
                  'checkout.successSubtitle',
                )}
              </p>
            </div>

            <section className="ck-receipt" aria-label={copy('Biên nhận đăng ký', 'checkout.receiptAria')}>
              <header className="ck-receipt-head">
                <div>
                  <span>{copy('Biên nhận điện tử', 'checkout.receiptKicker')}</span>
                  <strong>#{completedOrder.orderCode}</strong>
                </div>
                <span className={`ck-badge ${isBank ? 'is-bank' : isCenter ? 'is-center' : 'is-online'}`}>
                  {isBank
                    ? copy('Chuyển khoản', 'checkout.methodBank')
                    : isCenter
                      ? copy('Tại trung tâm', 'checkout.methodCenter')
                      : 'VNPAY'}
                </span>
              </header>

              <dl className="ck-receipt-list">
                {orderMeta.map((item) => (
                  <div key={item.label}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
                <div className="ck-receipt-course">
                  <dt>{copy('Khóa học đăng ký', 'checkout.courseLabel')}</dt>
                  <dd>
                    {completedOrder.courseTitle}
                    <span className={`ck-badge ${course.courseType === 'ONLINE' ? 'is-online' : 'is-offline'}`}>
                      {course.courseType === 'ONLINE' ? 'ONLINE' : 'OFFLINE'}
                    </span>
                  </dd>
                </div>
              </dl>

              <div className="ck-receipt-total">
                <span>{copy('Học phí cần thanh toán', 'checkout.amountDue')}</span>
                <strong>
                  <MoneyDisplay value={completedOrder.amount} />
                </strong>
              </div>
            </section>

            {/* HƯỚNG DẪN DÀNH CHO CHUYỂN KHOẢN NGÂN HÀNG */}
            {isBank && (
              <section className="ck-instruction is-bank">
                <header>
                  <span className="ck-instruction-icon"><BankOutlined /></span>
                  <div>
                    <h2>{copy('Thông tin tài khoản ngân hàng trung tâm', 'checkout.bankTitle')}</h2>
                    <p>{copy('Hoàn tất chuyển khoản để giữ chỗ cho bạn.', 'checkout.bankSubtitle')}</p>
                  </div>
                </header>
                <dl className="ck-instruction-list">
                  <div>
                    <dt>{copy('Ngân hàng', 'checkout.bankNameLabel')}</dt>
                    <dd>{copy('Ngân hàng Quân Đội (MB Bank)', 'checkout.bankName')}</dd>
                  </div>
                  <div>
                    <dt>{copy('Số tài khoản', 'checkout.accountNumber')}</dt>
                    <dd className="ck-copy-row">
                      <strong>09123456789</strong>
                      <button
                        type="button"
                        className="ck-copy"
                        onClick={() => copyToClipboard('09123456789', copy('Số tài khoản', 'checkout.accountNumber'))}
                      >
                        <CopyOutlined /> {copy('Chép', 'checkout.copy')}
                      </button>
                    </dd>
                  </div>
                  <div>
                    <dt>{copy('Chủ tài khoản', 'checkout.accountHolderLabel')}</dt>
                    <dd>{copy('TRUNG TAM TIENG ANH ECMS', 'checkout.accountHolder')}</dd>
                  </div>
                  <div>
                    <dt>{copy('Nội dung chuyển khoản', 'checkout.transferContent')}</dt>
                    <dd className="ck-copy-row">
                      <mark>ECMS {completedOrder.customerPhone} {completedOrder.orderCode}</mark>
                      <button
                        type="button"
                        className="ck-copy"
                        onClick={() =>
                          copyToClipboard(
                            `ECMS ${completedOrder.customerPhone} ${completedOrder.orderCode}`,
                            copy('Nội dung chuyển khoản', 'checkout.transferContent'),
                          )
                        }
                      >
                        <CopyOutlined /> {copy('Chép', 'checkout.copy')}
                      </button>
                    </dd>
                  </div>
                </dl>
                <p className="ck-instruction-note">
                  {copy(
                    'Chuyên viên học vụ sẽ liên hệ xác nhận và gửi thông tin khóa học ngay sau khi nhận được chuyển khoản.',
                    'checkout.bankNote',
                  )}
                </p>
              </section>
            )}

            {/* HƯỚNG DẪN DÀNH CHO THANH TOÁN TẠI TRUNG TÂM */}
            {isCenter && (
              <section className="ck-instruction is-center">
                <header>
                  <span className="ck-instruction-icon"><ShopOutlined /></span>
                  <div>
                    <h2>{copy('Hướng dẫn hoàn tất thủ tục tại trung tâm', 'checkout.centerTitle')}</h2>
                    <p>{copy('Vui lòng đến quầy tiếp nhận trong thời hạn bên dưới.', 'checkout.centerSubtitle')}</p>
                  </div>
                </header>
                <dl className="ck-instruction-list">
                  <div>
                    <dt>{copy('Địa chỉ cơ sở tiếp nhận', 'checkout.centerAddressLabel')}</dt>
                    <dd>{copy('Tòa nhà ECMS, 123 Đường Cầu Giấy, TP. Hà Nội', 'checkout.centerAddress')}</dd>
                  </div>
                  <div>
                    <dt>{copy('Thời gian mở cửa', 'checkout.centerHoursLabel')}</dt>
                    <dd>{copy('08:00 - 21:00 (Từ Thứ Hai đến Chủ Nhật)', 'checkout.centerHours')}</dd>
                  </div>
                  <div>
                    <dt>{copy('Thời hạn hoàn tất thủ tục', 'checkout.centerDeadlineLabel')}</dt>
                    <dd className="is-emphasis">{copy('Trong vòng 48 giờ kể từ khi đăng ký', 'checkout.centerDeadline')}</dd>
                  </div>
                </dl>
                <p className="ck-instruction-note">
                  {copy('Vui lòng đọc mã đơn', 'checkout.centerNoteLead')} <strong>#{completedOrder.orderCode}</strong>{' '}
                  {copy(
                    'hoặc số điện thoại của bạn tại quầy tiếp tân để nhận ưu đãi học phí và bộ giáo trình đi kèm.',
                    'checkout.centerNoteTail',
                  )}
                </p>
              </section>
            )}

            <div className="ck-success-actions">
              <Button size="large" onClick={() => navigate('/courses')}>
                {copy('Khám phá thêm khóa học', 'checkout.exploreMore')} <ArrowRightOutlined />
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MÀN HÌNH FORM CHECKOUT ĐĂNG KÝ MUA NGAY (CẢ ONLINE VÀ OFFLINE)
  // ══════════════════════════════════════════════════════════════════════════
  const dayLabels = isEn ? DAY_LABELS_EN : DAY_LABELS_VI;
  const scheduleLabel = (course.scheduleDays ?? [])
    .map((day) => dayLabels[day - 1] || `${copy('Ngày', 'checkout.day')} ${day}`)
    .join(' · ');
  const timeLabel = course.sessionStartTime
    ? `${clock(course.sessionStartTime)}${course.sessionEndTime ? ` – ${clock(course.sessionEndTime)}` : ''}`
    : '';
  const typeLabel = course.courseType === 'ONLINE' ? 'ONLINE' : 'OFFLINE';

  const submitLabel = selectedPaymentMethod === 'VNPAY'
    ? copy('Tiến hành thanh toán qua VNPAY', 'checkout.submitVnpay')
    : selectedPaymentMethod === 'BANK_TRANSFER'
      ? copy('Xác nhận & nhận thông tin chuyển khoản', 'checkout.submitBank')
      : copy('Xác nhận đăng ký thanh toán tại trung tâm', 'checkout.submitCenter');

  return (
    <div className="ck-page">
      <style>{`
        .ck-form .ant-input-affix-wrapper > .ant-input,
        .ck-form .ant-input-affix-wrapper > .ant-input:focus,
        .ck-form .ant-input-affix-wrapper > .ant-input:focus-visible {
          border: 0 !important;
          border-radius: 0 !important;
          outline: none !important;
          box-shadow: none !important;
          background: transparent !important;
        }
      `}</style>
      <div className="ck-shell">
        <button type="button" className="ck-back" onClick={() => navigate(`/courses/${course.id}`)}>
          <ArrowLeftOutlined /> {copy('Quay lại chi tiết khóa học', 'checkout.back')}
        </button>

        <header className="ck-head">
          <div className="ck-head-copy">
            <h1>{copy('Đăng ký & thanh toán khóa học', 'checkout.headTitle')}</h1>
            <p>
              {copy(
                'Đăng ký mua ngay không cần chờ tư vấn. Hỗ trợ cho cả hình thức học ONLINE và OFFLINE.',
                'checkout.headSubtitle',
              )}
            </p>
          </div>

          <ol className="ck-steps" aria-label={copy('Các bước thanh toán', 'checkout.stepsAria')}>
            <li className="is-active">
              <span>01</span>
              {copy('Thông tin', 'checkout.stepInfo')}
            </li>
            <li>
              <span>02</span>
              {copy('Thanh toán', 'checkout.stepPayment')}
            </li>
            <li>
              <span>03</span>
              {copy('Hoàn tất', 'checkout.stepDone')}
            </li>
          </ol>
        </header>

        <div className="ck-layout">
          {/* CỘT TRÁI: KHÓA HỌC + FORM ĐIỀN THÔNG TIN */}
          <div className="ck-main">
            <section className="ck-ticket" aria-label={copy('Khóa học đã chọn', 'checkout.selectedCourse')}>
              <div className={`ck-ticket-cover${course.thumbnailUrl ? ' has-image' : ''}`}>
                {course.thumbnailUrl ? (
                  <img src={course.thumbnailUrl} alt={course.title} />
                ) : (
                  <span className="ck-ticket-fallback" aria-hidden="true">
                    <BookOutlined />
                    <strong>ECMS</strong>
                  </span>
                )}
                <span className="ck-ticket-type">{typeLabel}</span>
              </div>

              <div className="ck-ticket-body">
                <span className="ck-ticket-kicker">{copy('Khóa học đã chọn', 'checkout.selectedCourse')}</span>
                <h2>{course.title}</h2>
                <div className="ck-ticket-meta">
                  {course.totalSessionsExpected ? (
                    <span>
                      <CalendarOutlined /> {course.totalSessionsExpected} {copy('buổi học', 'checkout.sessions')}
                    </span>
                  ) : null}
                  {scheduleLabel && (
                    <span>
                      <ClockCircleOutlined /> {scheduleLabel}
                      {timeLabel ? ` · ${timeLabel}` : ''}
                    </span>
                  )}
                </div>
              </div>

              <Link to={`/courses/${course.id}`} className="ck-ticket-link">
                {copy('Xem chi tiết', 'checkout.viewDetails')} <ArrowRightOutlined />
              </Link>
            </section>

            <section className="ck-form-card">
              <header className="ck-card-head">
                <span className="ck-card-index">01</span>
                <div>
                  <h2>{copy('Thông tin đăng ký', 'checkout.formTitle')}</h2>
                  <p>
                    {copy(
                      'Thông tin được dùng để tạo hồ sơ học viên, xuất hóa đơn và hoàn tất đăng ký khóa học.',
                      'checkout.formSubtitle',
                    )}
                  </p>
                </div>
              </header>

              <Form
                form={form}
                layout="vertical"
                className="ck-form"
                onFinish={handleCheckoutSubmit}
                initialValues={{ paymentMethod: 'VNPAY' }}
              >
                <Form.Item name="paymentMethod" hidden>
                  <Input />
                </Form.Item>

                {/* HỌ VÀ TÊN */}
                <Form.Item
                  label={copy('Họ và tên người đăng ký', 'checkout.fullName')}
                  name="fullName"
                  rules={[
                    { required: true, message: copy('Vui lòng nhập họ và tên của bạn', 'checkout.fullNameRequired') },
                    { min: 2, message: copy('Họ tên phải có ít nhất 2 ký tự', 'checkout.fullNameMin') },
                  ]}
                >
                  <Input
                    prefix={<UserOutlined />}
                    placeholder={copy('Ví dụ: Nguyễn Văn A', 'checkout.fullNamePlaceholder')}
                    size="large"
                  />
                </Form.Item>

                <div className="ck-form-pair">
                  <Form.Item
                    label={copy('Số điện thoại liên hệ', 'checkout.phone')}
                    name="phone"
                    rules={[{ validator: validatePhone }]}
                    tooltip={copy(
                      'Số điện thoại dùng để gửi mã xác nhận và cập nhật đăng ký khóa học',
                      'checkout.phoneTooltip',
                    )}
                  >
                    <Input prefix={<PhoneOutlined />} placeholder="0912 345 678" size="large" />
                  </Form.Item>

                  <Form.Item
                    label={copy('Email nhận hóa đơn & tài khoản', 'checkout.email')}
                    name="email"
                    rules={[{ validator: validateEmail }]}
                    tooltip={copy(
                      'Email để nhận biên lai học phí và thông tin đăng nhập tài khoản học viên',
                      'checkout.emailTooltip',
                    )}
                  >
                    <Input prefix={<MailOutlined />} placeholder="email@example.com" size="large" />
                  </Form.Item>
                </div>

                <Form.Item label={copy('Ghi chú thêm (Ca học mong muốn / Cơ sở học tập)', 'checkout.note')} name="note">
                  <Input.TextArea
                    rows={3}
                    placeholder={copy(
                      'Ví dụ: Mong muốn học ca tối 2-4-6, hoặc cơ sở Cầu Giấy...',
                      'checkout.notePlaceholder',
                    )}
                  />
                </Form.Item>

                <div className="ck-payment">
                  <header className="ck-payment-head">
                    <h3>{copy('Phương thức thanh toán', 'checkout.paymentTitle')}</h3>
                    <p>
                      {copy(
                        'Giao dịch được xử lý qua cổng thanh toán bảo mật, xác nhận tự động 24/7.',
                        'checkout.paymentDescription',
                      )}
                    </p>
                  </header>

                  <div className="ck-method is-selected">
                    <span className="ck-method-radio" aria-hidden="true" />
                    <span className="ck-method-logo">VNPAY</span>
                    <div className="ck-method-copy">
                      <strong>
                        {copy(
                          'Cổng thanh toán trực tuyến VNPAY',
                          'checkout.vnpayTitle',
                        )}
                      </strong>
                      <span>
                        {copy(
                          'Quét mã VietQR hoặc dùng thẻ ATM / Visa / Ví điện tử. Nhận tài khoản học viên ngay sau khi thanh toán.',
                          'checkout.vnpayDescription',
                        )}
                      </span>
                    </div>
                    <span className="ck-method-check" aria-hidden="true">
                      <CheckCircleFilled />
                    </span>
                  </div>

                  {course.courseType === 'OFFLINE' && (
                    <p className="ck-payment-hint">
                      <SafetyCertificateOutlined />{' '}
                      {copy(
                        'Khóa học tại trung tâm hiện hỗ trợ thanh toán trực tuyến qua VNPAY.',
                        'checkout.offlineHint',
                      )}
                    </p>
                  )}
                </div>

                {loginRequired && (
                  <Alert
                    className="ck-alert"
                    type="warning"
                    showIcon
                    message={copy(
                      'Email này đã gắn với một tài khoản học viên tại ECMS',
                      'checkout.loginRequiredTitle',
                    )}
                    description={copy(
                      'Hãy đăng nhập để gắn khóa học vào tài khoản hiện tại và tiếp tục thanh toán bằng VNPAY.',
                      'checkout.loginRequiredDesc',
                    )}
                    action={
                      <Button
                        size="small"
                        type="primary"
                        onClick={() =>
                          navigate('/login', {
                            state: {
                              from: { pathname: `/checkout/${course.id}` },
                              email: form.getFieldValue('email'),
                            },
                          })
                        }
                      >
                        {copy('Đăng nhập ngay', 'checkout.loginRequiredAction')}
                      </Button>
                    }
                  />
                )}

                {error && <Alert className="ck-alert" type="error" showIcon message={error} />}

                <Button type="primary" htmlType="submit" size="large" block loading={paying} className="ck-submit">
                  <CreditCardOutlined /> {submitLabel}
                </Button>

                <p className="ck-submit-note">
                  <SafetyCertificateOutlined />{' '}
                  {copy(
                    'Thông tin của bạn được mã hóa và chỉ dùng cho việc đăng ký khóa học tại ECMS.',
                    'checkout.submitNote',
                  )}
                </p>
              </Form>
            </section>
          </div>

          {/* CỘT PHẢI: TÓM TẮT ĐƠN HÀNG */}
          <aside className="ck-side">
            <div className="ck-summary">
              <header className="ck-summary-head">
                <h2>{copy('Tóm tắt đơn hàng', 'checkout.summaryTitle')}</h2>
                <span className="ck-summary-tag">ECMS</span>
              </header>

              <dl className="ck-summary-list">
                <div>
                  <dt>{copy('Khóa học', 'checkout.courseLabel')}</dt>
                  <dd>{course.title}</dd>
                </div>
                <div>
                  <dt>{copy('Hình thức', 'checkout.formatLabel')}</dt>
                  <dd>
                    <span className={`ck-badge ${course.courseType === 'ONLINE' ? 'is-online' : 'is-offline'}`}>
                      {course.courseType === 'ONLINE' ? <GlobalOutlined /> : <HomeOutlined />}
                      {typeLabel}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>{copy('Học phí niêm yết', 'checkout.listedTuition')}</dt>
                  <dd className={course.oldPrice && course.oldPrice > course.price ? 'is-struck' : undefined}>
                    <MoneyDisplay value={course.oldPrice || course.price} />
                  </dd>
                </div>
                {course.oldPrice && course.oldPrice > course.price && (
                  <div>
                    <dt>{copy('Ưu đãi giảm giá', 'checkout.discount')}</dt>
                    <dd className="is-discount">
                      − <MoneyDisplay value={course.oldPrice - course.price} />
                    </dd>
                  </div>
                )}
              </dl>

              <div className="ck-summary-total">
                <span>{copy('Tổng thanh toán', 'checkout.total')}</span>
                <strong>
                  <MoneyDisplay value={course.isFree ? 0 : course.price} />
                </strong>
              </div>

              <div className="ck-trust">
                <span className="ck-trust-icon"><ShieldIcon /></span>
                <div>
                  <strong>{copy('Bảo mật thông tin thanh toán', 'checkout.secureTitle')}</strong>
                  <p>
                    {copy(
                      'Thông tin đăng ký được ghi nhận tự động và gửi hóa đơn xác nhận ngay sau khi hoàn tất.',
                      'checkout.secureDescription',
                    )}
                  </p>
                </div>
              </div>

              <div className="ck-hotline">
                <span>{copy('Cần hỗ trợ thanh toán hoặc đăng ký khóa học?', 'checkout.supportTitle')}</span>
                <a href="tel:19006868">
                  <PhoneOutlined /> {copy('Hotline', 'checkout.hotline')} 1900 6868
                </a>
                <em>{copy('(Miễn cước)', 'checkout.tollFree')}</em>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
    <path
      d="M12 3.2 19 6v5.5c0 4.4-2.9 7.6-7 9.3-4.1-1.7-7-4.9-7-9.3V6l7-2.8Z"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="m8.8 12 2.2 2.2 4.3-4.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
