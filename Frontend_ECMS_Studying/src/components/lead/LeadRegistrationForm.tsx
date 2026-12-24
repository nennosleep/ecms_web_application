import { useEffect, useState, useMemo, useRef } from 'react';
import { Form, Input, Button, Select, Checkbox, Typography, Modal, Tag, Alert } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  CheckCircleOutlined,
  ArrowRightOutlined,
  InfoCircleOutlined,
  LoginOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';
import { useTranslation } from '@/hooks/useTranslation';
import { translatePublicCategory } from '@/locales/publicEn';

import { useAuth } from '@/hooks/useAuth';
import { leadApi } from '@/services/api/leads';
import { courseApi, categoryApi } from '@/services/api/course';
import type { CourseResponse, CategoryResponse } from '@/services/types/course';
import type { LeadRegisterPayload } from '@/services/types/lead';
import {
  normalizeEmail,
  normalizePhone,
  VIETNAMESE_PHONE_REGEX,
  EMAIL_REGEX,
} from '@/utils/leadValidators';

const { Title, Paragraph } = Typography;
const { Option, OptGroup } = Select;

interface FormValues {
  fullName: string;
  phone?: string;
  email?: string;
  categoryId?: number | string | 'ALL';
  courseId: number;
  isPlacementTest?: boolean;
  note?: string;
}

interface LeadRegistrationFormProps {
  initialCourseId?: number;
  compact?: boolean;
  onSuccess?: () => void;
}

interface CategoryOption {
  id: number | string;
  name: string;
}

const DEFAULT_CATEGORIES: CategoryOption[] = [
  { id: 1, name: 'Luyện thi IELTS' },
  { id: 2, name: 'Luyện thi TOEIC' },
  { id: 3, name: 'Tiếng Anh Giao tiếp' },
  { id: 4, name: 'Tiếng Anh Trẻ em & Thiếu niên' },
  { id: 5, name: 'Tiếng Anh Doanh nghiệp' },
];

const FALLBACK_COURSES: CourseResponse[] = [
  {
    id: 101,
    code: 'IELTS-FOUND',
    displayCode: 'IELTS 01',
    title: 'Khóa học IELTS Nền tảng (0 - 3.5+)',
    slug: 'ielts-nen-tang',
    shortDescription: 'Xây dựng nền tảng ngữ pháp, phát âm và từ vựng chuẩn chỉnh cho người mất gốc.',
    price: 3500000,
    isFree: false,
    courseType: 'OFFLINE',
    progressType: 'COMPLETION_BASED',
    status: 'PUBLISHED',
    categoryId: 1,
    categoryName: 'Luyện thi IELTS',
    currentStudents: 15,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdById: 1,
  },
  {
    id: 102,
    code: 'IELTS-INTENSIVE',
    displayCode: 'IELTS 02',
    title: 'Khóa học IELTS Bứt phá (5.0 - 6.5+)',
    slug: 'ielts-but-pha',
    shortDescription: 'Chiến thuật làm bài 4 kỹ năng Nghe - Nói - Đọc - Viết thực chiến cam kết đầu ra.',
    price: 5500000,
    isFree: false,
    courseType: 'OFFLINE',
    progressType: 'COMPLETION_BASED',
    status: 'PUBLISHED',
    categoryId: 1,
    categoryName: 'Luyện thi IELTS',
    currentStudents: 22,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdById: 1,
  },
  {
    id: 103,
    code: 'IELTS-MASTER',
    displayCode: 'IELTS 03',
    title: 'Khóa học IELTS Chuyên sâu Master (7.0 - 8.5+)',
    slug: 'ielts-chuyen-sau-master',
    shortDescription: 'Luyện đề nâng cao cùng cựu giám khảo chấm thi IDP/BC chinh phục học bổng.',
    price: 7800000,
    isFree: false,
    courseType: 'OFFLINE',
    progressType: 'COMPLETION_BASED',
    status: 'PUBLISHED',
    categoryId: 1,
    categoryName: 'Luyện thi IELTS',
    currentStudents: 12,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdById: 1,
  },
  {
    id: 201,
    code: 'TOEIC-2SKILL',
    displayCode: 'TOEIC 01',
    title: 'Khóa học TOEIC 2 Kỹ năng (Nghe - Đọc 650+)',
    slug: 'toeic-2-ky-nang',
    shortDescription: 'Nắm vững mẹo bẫy đề thi và từ vựng trọng điểm công sở đạt chuẩn tốt nghiệp đại học.',
    price: 3200000,
    isFree: false,
    courseType: 'OFFLINE',
    progressType: 'COMPLETION_BASED',
    status: 'PUBLISHED',
    categoryId: 2,
    categoryName: 'Luyện thi TOEIC',
    currentStudents: 28,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdById: 1,
  },
  {
    id: 202,
    code: 'TOEIC-4SKILL',
    displayCode: 'TOEIC 02',
    title: 'Khóa học TOEIC 4 Kỹ năng Toàn diện (800+)',
    slug: 'toeic-4-ky-nang',
    shortDescription: 'Tự tin giao tiếp và làm việc trong môi trường tập đoàn đa quốc gia.',
    price: 4900000,
    isFree: false,
    courseType: 'OFFLINE',
    progressType: 'COMPLETION_BASED',
    status: 'PUBLISHED',
    categoryId: 2,
    categoryName: 'Luyện thi TOEIC',
    currentStudents: 18,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdById: 1,
  },
  {
    id: 301,
    code: 'COMM-BASIC',
    displayCode: 'COMM 01',
    title: 'Khóa học Tiếng Anh Giao tiếp Phản xạ Tự nhiên',
    slug: 'tieng-anh-giao-tiep-phan-xa',
    shortDescription: 'Xóa bỏ rào cản sợ nói, tự tin giao tiếp đời sống và du lịch sau 3 tháng.',
    price: 2800000,
    isFree: false,
    courseType: 'OFFLINE',
    progressType: 'COMPLETION_BASED',
    status: 'PUBLISHED',
    categoryId: 3,
    categoryName: 'Tiếng Anh Giao tiếp',
    currentStudents: 30,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdById: 1,
  },
  {
    id: 302,
    code: 'COMM-ADV',
    displayCode: 'COMM 02',
    title: 'Khóa học Tiếng Anh Giao tiếp Thuyết trình & Đàm phán',
    slug: 'tieng-anh-thuyet-trinh-dam-phan',
    shortDescription: 'Kỹ năng pitching, đàm phán hợp đồng và làm việc chuyên nghiệp.',
    price: 4200000,
    isFree: false,
    courseType: 'OFFLINE',
    progressType: 'COMPLETION_BASED',
    status: 'PUBLISHED',
    categoryId: 3,
    categoryName: 'Tiếng Anh Giao tiếp',
    currentStudents: 14,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdById: 1,
  },
  {
    id: 401,
    code: 'KIDS-CAMBRIDGE',
    displayCode: 'KIDS 01',
    title: 'Tiếng Anh Trẻ em Thiếu nhi Cambridge (Starters/Movers)',
    slug: 'tieng-anh-thieu-nhi-cambridge',
    shortDescription: 'Phương pháp học qua trò chơi và hình ảnh trực quan kích thích tư duy ngôn ngữ.',
    price: 3600000,
    isFree: false,
    courseType: 'OFFLINE',
    progressType: 'COMPLETION_BASED',
    status: 'PUBLISHED',
    categoryId: 4,
    categoryName: 'Tiếng Anh Trẻ em & Thiếu niên',
    currentStudents: 25,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdById: 1,
  },
  {
    id: 501,
    code: 'BIZ-ENGLISH',
    displayCode: 'BIZ 01',
    title: 'Tiếng Anh Doanh nghiệp & Thương mại Quốc tế',
    slug: 'tieng-anh-doanh-nghiep',
    shortDescription: 'Chương trình đào tạo thiết kế may đo riêng theo đặc thù ngành nghề của doanh nghiệp.',
    price: 6000000,
    isFree: false,
    courseType: 'OFFLINE',
    progressType: 'COMPLETION_BASED',
    status: 'PUBLISHED',
    categoryId: 5,
    categoryName: 'Tiếng Anh Doanh nghiệp',
    currentStudents: 10,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdById: 1,
  },
];

export default function LeadRegistrationForm({
  initialCourseId,
  compact = false,
  onSuccess,
}: LeadRegistrationFormProps) {
  const { t, isEn } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [form] = Form.useForm<FormValues>();
  const [loading, setLoading] = useState(false);
  const [courses, setCourses] = useState<CourseResponse[]>(FALLBACK_COURSES);
  const [categories, setCategories] = useState<CategoryOption[]>(DEFAULT_CATEGORIES);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [courseSelectOpen, setCourseSelectOpen] = useState(false);
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [submittedLead, setSubmittedLead] = useState<{
    fullName: string;
    phone: string;
    email: string;
    courseName?: string;
    isPlacementTest?: boolean;
  } | null>(null);

  // ── Kiểm tra SĐT / Email trùng học viên cũ ──
  const [existingStudent, setExistingStudent] = useState<{ maskedName: string; studentStatus: string } | null>(null);
  const checkContactDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Tự động điền thông tin cũ nếu khách đã đăng nhập
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const authUser = user as { fullName?: string; email?: string; phone?: string };
    const currentValues = form.getFieldsValue(['fullName', 'phone', 'email']);
    form.setFieldsValue({
      fullName: currentValues.fullName || authUser.fullName || undefined,
      phone: currentValues.phone || authUser.phone || undefined,
      email: currentValues.email || authUser.email || undefined,
    });
    setExistingStudent(null);
  }, [isAuthenticated, user, form]);

  const triggerCheckContact = (phone?: string, email?: string, immediate = false) => {
    if (checkContactDebounceRef.current) clearTimeout(checkContactDebounceRef.current);
    const hasPhone = Boolean(phone && phone.trim().length >= 9);
    const hasEmail = Boolean(email && email.includes('@') && email.includes('.'));
    if (!hasPhone && !hasEmail) {
      setExistingStudent(null);
      return;
    }
    const runCheck = async () => {
      try {
        const result = await leadApi.checkContact({
          phone: hasPhone ? normalizePhone(phone!.trim()) : undefined,
          email: hasEmail ? normalizeEmail(email!.trim()) : undefined,
        });
        if (result.isExistingStudent && result.maskedName) {
          setExistingStudent({
            maskedName: result.maskedName,
            studentStatus: result.studentStatus || 'ACTIVE',
          });
        } else {
          setExistingStudent(null);
        }
      } catch {
        setExistingStudent(null);
      }
    };
    if (immediate) {
      void runCheck();
    } else {
      checkContactDebounceRef.current = setTimeout(() => {
        void runCheck();
      }, 350);
    }
  };

  // Theo dõi giá trị danh mục đã chọn từ Form store thông qua AntD useWatch
  const selectedCategory = Form.useWatch('categoryId', form) ?? 'ALL';

  // 1. Tải hết khóa học PUBLISHED và danh mục qua phân trang, không cắt ở 50 mục.
  useEffect(() => {
    let mounted = true;
    setLoadingCourses(true);

    const loadAllPublishedCourses = async () => {
      const pageSize = 100;
      const result: CourseResponse[] = [];
      let page = 0;
      while (true) {
        const response = await courseApi.search({ status: 'PUBLISHED', page, size: pageSize });
        const content = response?.content ?? [];
        result.push(...content);
        if (response.last || content.length === 0) break;
        page += 1;
      }
      return result;
    };

    const loadAllCategories = async () => {
      const pageSize = 100;
      const result: CategoryResponse[] = [];
      let page = 0;
      while (true) {
        const response = await categoryApi.list({ page, size: pageSize });
        const content = response?.content ?? [];
        result.push(...content);
        if (response.last || content.length === 0) break;
        page += 1;
      }
      return result;
    };

    Promise.allSettled([
      loadAllPublishedCourses(),
      loadAllCategories(),
    ])
      .then(([coursesRes, categoriesRes]) => {
        if (!mounted) return;

        let loadedCourses: CourseResponse[] = [];
        if (coursesRes.status === 'fulfilled') {
          loadedCourses = coursesRes.value;
        } else {
          // Dùng fallback courses nếu BE chưa có data hoặc đang offline
          loadedCourses = FALLBACK_COURSES;
        }
        setCourses(loadedCourses);

        // Thu thập danh mục từ BE API và từ chính danh sách khóa học
        const catMap = new Map<number | string, string>();

        if (
          categoriesRes.status === 'fulfilled'
        ) {
          categoriesRes.value.forEach((cat: CategoryResponse) => {
            if (cat.id && cat.name) {
              catMap.set(cat.id, cat.name);
            }
          });
        }

        // Bổ sung danh mục từ các khóa học
        loadedCourses.forEach((c) => {
          if (c.categoryId && c.categoryName) {
            catMap.set(c.categoryId, c.categoryName);
          }
        });

        // Nếu chưa có danh mục nào, dùng DEFAULT_CATEGORIES
        if (catMap.size === 0) {
          DEFAULT_CATEGORIES.forEach((cat) => catMap.set(cat.id, cat.name));
        }

        const list: CategoryOption[] = Array.from(catMap.entries()).map(([id, name]) => ({
          id,
          name,
        }));
        setCategories(list);
      })
      .catch((err) => {
        console.warn('Không thể nạp danh mục/khóa học từ API, sử dụng dữ liệu mặc định:', err);
        if (mounted) {
          setCourses(FALLBACK_COURSES);
          setCategories(DEFAULT_CATEGORIES);
        }
      })
      .finally(() => {
        if (mounted) setLoadingCourses(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // 2. Đồng bộ khóa được chọn sẵn, kể cả khi khóa không nằm trong 50 kết quả đầu.
  useEffect(() => {
    if (!initialCourseId) return;
    let mounted = true;
    courseApi.getById(initialCourseId)
      .then((targetCourse) => {
        if (!mounted) return;
        if (targetCourse.status !== 'PUBLISHED') {
          form.setFieldsValue({ categoryId: 'ALL', courseId: undefined });
          return;
        }

        setCourses((current) => current.some((course) => course.id === targetCourse.id)
          ? current
          : [targetCourse, ...current]);
        if (targetCourse.categoryId && targetCourse.categoryName) {
          setCategories((current) => current.some((category) => String(category.id) === String(targetCourse.categoryId))
            ? current
            : [...current, { id: targetCourse.categoryId!, name: targetCourse.categoryName! }]);
        }
        form.setFieldsValue({
          categoryId: targetCourse.categoryId || 'ALL',
          courseId: targetCourse.id,
        });
      })
      .catch(() => {
        if (mounted) form.setFieldsValue({ categoryId: 'ALL', courseId: undefined });
      });

    return () => {
      mounted = false;
    };
  }, [initialCourseId, form]);

  // 3. So khớp khóa học với đúng danh mục đã chọn.
  const isCourseMatchCategory = (course: CourseResponse, catIdOrAll: number | string | 'ALL'): boolean => {
    if (!catIdOrAll || catIdOrAll === 'ALL') {
      return true;
    }

    const selectedCatStr = String(catIdOrAll);
    const targetCat = categories.find((c) => String(c.id) === selectedCatStr);
    const targetName = (targetCat ? targetCat.name : '').toLowerCase().trim();

    if (!targetCat) return false;

    // Ưu tiên ID để không lẫn khóa thuộc danh mục khác chỉ vì trùng từ khóa.
    if (course.categoryId !== undefined && course.categoryId !== null) {
      return String(course.categoryId) === selectedCatStr;
    }

    return Boolean(course.categoryName && targetName
      && course.categoryName.toLowerCase().trim() === targetName);
  };

  // 4. Lọc danh sách khóa học theo danh mục đã chọn
  const filteredCourses = useMemo(() => {
    if (!selectedCategory || selectedCategory === 'ALL') {
      return courses;
    }
    return courses.filter((c) => isCourseMatchCategory(c, selectedCategory));
  }, [courses, selectedCategory, categories]);

  // 5. Nhóm các khóa học theo danh mục khi chọn "Tất cả danh mục"
  const groupedCourses = useMemo(() => {
    const map = new Map<string, CourseResponse[]>();
    courses.forEach((c) => {
      const groupName = c.categoryName
        ? (isEn ? translatePublicCategory(c.categoryName) : c.categoryName)
        : t('lead.form.allCourses', 'Khóa học tiêu biểu');
      if (!map.has(groupName)) {
        map.set(groupName, []);
      }
      map.get(groupName)!.push(c);
    });
    return Array.from(map.entries());
  }, [courses, t, isEn]);

  // Format nhãn loại hình học
  const formatCourseTypeTag = (type?: string) => {
    if (type === 'ONLINE') return t('lead.form.courseTypeOnline', ' [Trực tuyến]');
    if (type === 'OFFLINE') return t('lead.form.courseTypeOffline', ' [Tại trung tâm]');
    return '';
  };

  // 7. Validator nghiệp vụ: Bắt buộc cung cấp ít nhất SĐT hoặc Email (FR_02)
  const validatePhone = (_: unknown, value?: string) => {
    const emailValue = form.getFieldValue('email');
    const hasEmail = Boolean(emailValue && emailValue.trim() !== '');
    const phoneTrimmed = value ? value.trim() : '';

    if (!phoneTrimmed && !hasEmail) {
      return Promise.reject(new Error(t('lead.form.contactRequired', 'Vui lòng nhập Số điện thoại hoặc Email')));
    }

    if (phoneTrimmed) {
      const cleaned = normalizePhone(phoneTrimmed);
      if (!VIETNAMESE_PHONE_REGEX.test(cleaned)) {
        return Promise.reject(
          new Error(t('lead.form.phoneInvalid', 'Số điện thoại không đúng định dạng (+84 hoặc 03x, 05x, 07x, 08x, 09x)'))
        );
      }
    }
    return Promise.resolve();
  };

  const validateEmail = (_: unknown, value?: string) => {
    const phoneValue = form.getFieldValue('phone');
    const hasPhone = Boolean(phoneValue && phoneValue.trim() !== '');
    const emailTrimmed = value ? value.trim() : '';

    if (!emailTrimmed && !hasPhone) {
      return Promise.reject(new Error(t('lead.form.emailRequired', 'Vui lòng nhập Email hoặc Số điện thoại')));
    }

    if (emailTrimmed) {
      const normalized = normalizeEmail(emailTrimmed);
      if (!EMAIL_REGEX.test(normalized)) {
        return Promise.reject(new Error(t('lead.form.emailInvalid', 'Email không đúng định dạng (vd: user@example.com)')));
      }
    }
    return Promise.resolve();
  };

  // 8. Xử lý gửi Form đăng ký Lead
  const handleSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const cleanedEmail = values.email && values.email.trim() ? normalizeEmail(values.email) : undefined;
      const cleanedPhone = values.phone && values.phone.trim() ? normalizePhone(values.phone) : undefined;

      if (!cleanedEmail && !cleanedPhone) {
        toast.error(t('lead.form.phoneOrEmailToast', 'Vui lòng nhập ít nhất Số điện thoại hoặc Email để liên hệ'));
        return;
      }

      if (!values.courseId) {
        toast.error(t('lead.form.courseToast', 'Vui lòng chọn khóa học bạn muốn đăng ký tư vấn'));
        return;
      }

      const noteParts: string[] = [];
      if (values.isPlacementTest) {
        noteParts.push('[YÊU CẦU ĐÁNH GIÁ ĐẦU VÀO - PLACEMENT TEST]');
      }
      if (values.note && values.note.trim()) {
        noteParts.push(values.note.trim());
      }
      const combinedNote = noteParts.join(' | ');

      const payload: LeadRegisterPayload = {
        fullName: values.fullName.trim(),
        email: cleanedEmail,
        phone: cleanedPhone,
        courseId: Number(values.courseId),
        note: combinedNote || undefined,
      };

      await leadApi.register(payload);

      const selectedCourseObj = courses.find((c) => c.id === values.courseId);

      setSubmittedLead({
        fullName: values.fullName.trim(),
        email: cleanedEmail || t('lead.form.emailNotProvided', 'Chưa cung cấp (chờ liên hệ qua SĐT)'),
        phone: cleanedPhone || t('lead.form.phoneNotProvided', 'Chưa cung cấp (chờ liên hệ qua Email)'),
        courseName: selectedCourseObj ? selectedCourseObj.title : t('lead.form.courseFallback', 'Khóa học đã chọn'),
        isPlacementTest: values.isPlacementTest,
      });

      setSuccessModalVisible(true);
      form.resetFields();
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: unknown) {
      console.error('Lỗi khi gửi đăng ký tư vấn:', err);
      const serverMessage =
        (err as { message?: string; response?: { data?: { message?: string } } })?.response
          ?.data?.message ||
        (err as { message?: string })?.message;
      toast.error(isEn
        ? t('lead.form.serverError', 'Đã có lỗi xảy ra khi gửi thông tin. Vui lòng thử lại hoặc gọi đường dây nóng!')
        : serverMessage || t('lead.form.serverError', 'Đã có lỗi xảy ra khi gửi thông tin. Vui lòng thử lại hoặc gọi đường dây nóng!'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Form
        form={form}
        layout="vertical"
        className={compact ? 'lead-form lead-form-compact' : 'lead-form lead-form-full'}
        onFinish={handleSubmit}
        initialValues={{
          isPlacementTest: false,
          categoryId: 'ALL',
          courseId: undefined,
        }}
      >
        {!compact && (
          <div className="lead-form-intro">
            <span className="lead-form-kicker">{t('lead.form.kicker', 'Biểu mẫu đăng ký')}</span>
            <h3 className="lead-form-title">{t('lead.form.title', 'Đăng ký nhận tư vấn & kiểm tra trình độ')}</h3>
            <p className="lead-form-sub">
              {t('lead.form.subtitle', 'Điền thông tin bên dưới — tư vấn viên sẽ liên hệ và xếp lịch kiểm tra trong 24 giờ.')}
            </p>
          </div>
        )}

        <div className="lead-progress" aria-hidden="true">
          <div className="lead-progress-step is-active">
            <span className="lead-progress-num">01</span>
            <span className="lead-progress-label">{t('lead.form.step1', 'Thông tin liên hệ')}</span>
          </div>
          <span className="lead-progress-bar" />
          <div className="lead-progress-step">
            <span className="lead-progress-num">02</span>
            <span className="lead-progress-label">{t('lead.form.step2', 'Khóa học & nhu cầu')}</span>
          </div>
        </div>

        <div className="lead-section-label">{t('lead.form.step1', 'Thông tin liên hệ')}</div>

        {/* HỌ VÀ TÊN (BẮT BUỘC) */}
        <Form.Item
          name="fullName"
          label={<span className="lead-label">{t('lead.form.name', 'Họ và tên')}</span>}
          style={compact ? { marginBottom: 8 } : undefined}
          rules={[
            { required: true, message: t('lead.form.nameRequired', 'Vui lòng nhập họ và tên của bạn') },
            { min: 2, message: t('lead.form.nameMin', 'Họ tên phải có ít nhất 2 ký tự') },
          ]}
        >
          <Input
            placeholder={t('lead.form.namePlaceholder', 'Ví dụ: Nguyễn Văn A')}
            size={compact ? 'middle' : 'large'}
          />
        </Form.Item>

        {/* SĐT HOẶC EMAIL (BẮT BUỘC ÍT NHẤT 1 TRONG 2) */}
        <div className="lead-form-pair">
          <Form.Item
            name="phone"
            label={
              <span className="lead-label">
                {t('lead.form.phone', 'Số điện thoại')} <span className="lead-req">*</span>
              </span>
            }
            style={compact ? { marginBottom: 8 } : undefined}
            dependencies={['email']}
            rules={[{ validator: validatePhone }]}
            tooltip={t('lead.form.phoneTooltip', 'Bắt buộc nhập Số điện thoại hoặc Email để tư vấn viên liên hệ hỗ trợ')}
          >
            <Input
              placeholder="0912 345 678"
              size={compact ? 'middle' : 'large'}
              onChange={(e) => {
                if (!isAuthenticated) {
                  triggerCheckContact(e.target.value, form.getFieldValue('email'));
                }
              }}
              onBlur={(e) => {
                if (!isAuthenticated) {
                  triggerCheckContact(e.target.value, form.getFieldValue('email'), true);
                }
              }}
            />
          </Form.Item>

          <Form.Item
            name="email"
            label={
              <span className="lead-label">
                {t('lead.form.email', 'Email')} <span className="lead-req">*</span>
              </span>
            }
            style={compact ? { marginBottom: 8 } : undefined}
            dependencies={['phone']}
            rules={[{ validator: validateEmail }]}
            tooltip={t('lead.form.emailTooltip', 'Bắt buộc nhập Email hoặc Số điện thoại để gửi lộ trình và thông tin tài khoản')}
          >
            <Input
              placeholder="email@example.com"
              size={compact ? 'middle' : 'large'}
              onChange={(e) => {
                if (!isAuthenticated) {
                  triggerCheckContact(form.getFieldValue('phone'), e.target.value);
                }
              }}
              onBlur={(e) => {
                if (!isAuthenticated) {
                  triggerCheckContact(form.getFieldValue('phone'), e.target.value, true);
                }
              }}
            />
          </Form.Item>
        </div>

        {existingStudent && !isAuthenticated && (
          <Alert
            type="warning"
            showIcon
            icon={<WarningOutlined />}
            style={{ marginBottom: 14, borderRadius: 8 }}
            message={
              <span style={{ fontWeight: 600 }}>
                Bạn đã từng học tại trung tâm ({existingStudent.maskedName})!
              </span>
            }
            description="Đăng nhập bằng tài khoản học viên để hệ thống tự động điền thông tin cũ của bạn khi chọn khóa học cần tư vấn."
            action={
              <Button
                size="small"
                type="primary"
                icon={<LoginOutlined />}
                onClick={() => navigate('/login', { state: { from: location } })}
              >
                Đăng nhập ngay
              </Button>
            }
          />
        )}

        <div className="lead-form-hint">
          <InfoCircleOutlined aria-hidden="true" />
          <span>
            {t('lead.form.contactHint', 'Điền ít nhất Số điện thoại hoặc Email chính xác để nhận phản hồi từ tư vấn viên.')}
          </span>
        </div>

        <div className="lead-section-label lead-section-label--secondary">
          {t('lead.form.step2', 'Khóa học & nhu cầu')}
        </div>

        {/* LỌC THEO DANH MỤC KHÓA HỌC */}
        <div className="lead-form-pair">
        <Form.Item
          name="categoryId"
          label={
            <div className="lead-label-row">
              <span className="lead-label">{t('lead.form.category', 'Danh mục khóa học')}</span>
            </div>
          }
          tooltip={t('lead.form.categoryTooltip', 'Chọn danh mục để xem ngay các khóa học tương ứng')}
          style={compact ? { marginBottom: 8 } : undefined}
        >
          <Select
            placeholder={t('lead.form.categoryPlaceholder', '-- Chọn danh mục để lọc khóa học --')}
            size={compact ? 'middle' : 'large'}
            onChange={(val) => {
              form.setFieldValue('categoryId', val);

              // Kiểm tra nếu khóa học hiện tại không thuộc danh mục mới chọn thì xóa đi để chọn lại
              const currentCourseId = form.getFieldValue('courseId');
              if (currentCourseId) {
                const isStillMatch = isCourseMatchCategory(
                  courses.find((c) => c.id === currentCourseId) || ({} as CourseResponse),
                  val
                );
                if (!isStillMatch) {
                  form.setFieldsValue({ courseId: undefined as unknown as number });
                }
              }

              // ✅ TỰ ĐỘNG SỔ DANH SÁCH KHÓA HỌC TƯƠNG ỨNG ĐỂ NGƯỜI DÙNG CHỌN NGAY
              setTimeout(() => {
                setCourseSelectOpen(true);
              }, 120);
            }}
          >
            <Option value="ALL">{t('lead.form.allCategories', 'Tất cả danh mục')}</Option>
            {categories.map((cat) => (
              <Option key={cat.id} value={cat.id}>
                {isEn ? translatePublicCategory(cat.name) : cat.name}
              </Option>
            ))}
          </Select>
        </Form.Item>

        {/* KHÓA HỌC QUAN TÂM (BẮT BUỘC CHỌN - TỰ ĐỘNG SỔ XUỐNG KHI CHỌN DANH MỤC) */}
        <Form.Item
          name="courseId"
          label={
            <div className="lead-label-row">
              <span className="lead-label">
                {t('lead.form.course', 'Khóa học quan tâm')} <span className="lead-req">*</span>
              </span>
            </div>
          }
          rules={[{ required: true, message: t('lead.form.courseRequired', 'Vui lòng chọn khóa học bạn muốn đăng ký tư vấn') }]}
          tooltip={t('lead.form.courseTooltip', 'Bắt buộc chọn khóa học để tư vấn viên chuẩn bị thông tin lộ trình và học phí chính xác')}
          style={compact ? { marginBottom: 8 } : undefined}
        >
          <Select
            open={courseSelectOpen}
            onDropdownVisibleChange={(open) => setCourseSelectOpen(open)}
            onSelect={() => setCourseSelectOpen(false)}
            placeholder={
              loadingCourses
                ? t('lead.form.courseLoading', 'Đang tải danh sách khóa học...')
                : filteredCourses.length > 0
                  ? t('lead.form.coursePlaceholder', '-- Chọn khóa học --')
                  : t('lead.form.courseEmpty', '-- Chưa có khóa học trong danh mục này --')
            }
            size={compact ? 'middle' : 'large'}
            loading={loadingCourses}
            showSearch
            optionFilterProp="children"
            optionLabelProp="title"
            popupMatchSelectWidth={420}
          >
            {selectedCategory === 'ALL'
              ? groupedCourses.map(([groupName, groupList]) => (
                  <OptGroup key={groupName} label={groupName}>
                    {groupList.map((c) => (
                      <Option
                        key={c.id}
                        value={c.id}
                        title={`${c.code} · ${c.title}${formatCourseTypeTag(c.courseType)}`}
                      >
                        <div style={{ padding: '3px 0', lineHeight: 1.45 }}>
                          <div style={{ color: '#1e3a8a', fontWeight: 700, fontFamily: 'monospace' }}>
                            Mã khóa: {c.code}
                          </div>
                          <div style={{ color: '#334155', fontWeight: 500 }}>
                            {c.title}{formatCourseTypeTag(c.courseType)}
                          </div>
                        </div>
                      </Option>
                    ))}
                  </OptGroup>
                ))
              : filteredCourses.map((c) => (
                  <Option
                    key={c.id}
                    value={c.id}
                    title={`${c.code} · ${c.title}${formatCourseTypeTag(c.courseType)}`}
                  >
                    <div style={{ padding: '3px 0', lineHeight: 1.45 }}>
                      <div style={{ color: '#1e3a8a', fontWeight: 700, fontFamily: 'monospace' }}>
                        Mã khóa: {c.code}
                      </div>
                      <div style={{ color: '#334155', fontWeight: 500 }}>
                        {c.title}{formatCourseTypeTag(c.courseType)}
                      </div>
                    </div>
                  </Option>
                ))}
          </Select>
        </Form.Item>
        </div>

        {/* ĐĂNG KÝ KIỂM TRA TRÌNH ĐỘ ĐẦU VÀO */}
        <Form.Item
          name="isPlacementTest"
          valuePropName="checked"
          className="lead-placement"
          style={{ marginBottom: compact ? 8 : 14 }}
        >
          <Checkbox className="lead-placement-box">
            <span className="lead-placement-copy">
              <span className="lead-placement-title">
                {t('lead.form.placement', 'Đăng ký làm bài kiểm tra trình độ đầu vào')}
                <Tag color="cyan" className="lead-placement-tag">
                  {t('lead.form.free', 'Miễn phí')}
                </Tag>
              </span>
            </span>
          </Checkbox>
        </Form.Item>

        {/* GHI CHÚ / NHU CẦU */}
        <Form.Item
          name="note"
          label={<span className="lead-label">{t('lead.form.needs', 'Nhu cầu tư vấn / Ghi chú thêm')}</span>}
          style={compact ? { marginBottom: 10 } : undefined}
        >
          <Input.TextArea
            rows={compact ? 2 : 3}
            placeholder={t('lead.form.notesPlaceholder', 'Ví dụ: Mong muốn đạt IELTS 6.5 trong 6 tháng, thời gian rảnh buổi tối 2-4-6...')}
          />
        </Form.Item>

        {/* NÚT GỬI */}
        <div className="lead-submit-wrap">
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            className="lead-submit"
            block
            loading={loading}
          >
            {t('lead.form.submit', 'Gửi thông tin đăng ký tư vấn')}
            <ArrowRightOutlined className="lead-submit-arrow" />
          </Button>
        </div>
      </Form>

      {/* Modal xác nhận đăng ký thành công */}
      <Modal
        open={successModalVisible}
        onOk={() => setSuccessModalVisible(false)}
        onCancel={() => setSuccessModalVisible(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setSuccessModalVisible(false)}>
            {t('lead.form.closeSuccess', 'Đã hiểu & Đóng')}
          </Button>,
        ]}
        centered
        width={540}
        className="lead-success-modal"
      >
        <div className="lead-success">
          <span className="lead-success-icon" aria-hidden="true">
            <CheckCircleOutlined />
          </span>
          <Title level={3} className="lead-success-title">
            {t('lead.form.successTitle', 'Đăng ký tư vấn thành công!')}
          </Title>
          <Paragraph type="secondary" className="lead-success-lead">
            {t('lead.form.successDescription', 'Hệ thống ECMS đã ghi nhận thông tin đăng ký quan tâm của bạn qua Form Web.')}
          </Paragraph>

          {submittedLead && (
            <div className="lead-success-card">
              <div className="lead-success-row">
                <span>{t('lead.form.summaryName', 'Họ và tên')}</span>
                <strong>{submittedLead.fullName}</strong>
              </div>
              <div className="lead-success-row">
                <span>{t('lead.form.summaryPhone', 'Số điện thoại')}</span>
                <strong>{submittedLead.phone}</strong>
              </div>
              <div className="lead-success-row">
                <span>{t('lead.form.summaryEmail', 'Email')}</span>
                <strong>{submittedLead.email}</strong>
              </div>
              <div className="lead-success-row">
                <span>{t('lead.form.summaryCourse', 'Khóa học quan tâm')}</span>
                <strong className="lead-success-course">{submittedLead.courseName}</strong>
              </div>
              {submittedLead.isPlacementTest && (
                <div className="lead-success-tag">
                  <Tag color="green">{t('lead.form.placementRegistered', 'Đã đăng ký kiểm tra trình độ đầu vào')}</Tag>
                </div>
              )}
            </div>
          )}

          <div className="lead-success-next">
            <span className="lead-success-next-title">{t('lead.form.successNext', 'Quy trình tiếp theo')}</span>
            <Paragraph>
              {t('lead.form.nextStepsDescription', 'Hồ sơ của bạn đã được chuyển vào hàng đợi xử lý. Tư vấn viên phụ trách sẽ liên hệ qua điện thoại hoặc email để hỗ trợ lộ trình học tập, lịch học và học phí ưu đãi trong vòng 24 giờ.')}
            </Paragraph>
          </div>
        </div>
      </Modal>
    </>
  );
}
