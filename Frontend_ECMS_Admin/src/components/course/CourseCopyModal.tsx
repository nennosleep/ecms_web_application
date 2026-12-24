import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Form, Input, Switch, Alert, Typography } from 'antd';
import { CopyOutlined } from '@ant-design/icons';
import toast from 'react-hot-toast';

import { courseApi } from '@/services/api/course/courseApi';
import type { CourseCopyRequest, CourseResponse } from '@/services/types/course';

const { Text } = Typography;

export type CopyableCourse = Pick<
  CourseResponse,
  'id' | 'title' | 'code' | 'displayCode'
>;

interface CourseCopyModalProps {
  open: boolean;
  course: CopyableCourse | null;
  mode: 'admin' | 'instructor';
  onClose: () => void;
  onSuccess?: (copiedCourseId: number) => void;
}

interface CopyFormValues {
  newTitle: string;
  newDisplayCode: string;
  resetPrice: boolean;
}

const buildSuggestedCode = (baseCode?: string) => {
  const clean = (baseCode || 'COURSE')
    .replace(/[^A-Za-z0-9_-]/g, '')
    .toUpperCase()
    .slice(0, 18);
  const suffix = new Date().getFullYear().toString().slice(-2);
  return `${clean}-COPY${suffix}`;
};

const CourseCopyModal = ({
  open,
  course,
  mode,
  onClose,
  onSuccess,
}: CourseCopyModalProps) => {
  const navigate = useNavigate();
  const [form] = Form.useForm<CopyFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open && course) {
      setErrorMsg(null);
      form.setFieldsValue({
        newTitle: `${course.title} (Bản sao)`,
        newDisplayCode: buildSuggestedCode(course.displayCode || course.code),
        resetPrice: false,
      });
    } else if (!open) {
      form.resetFields();
      setErrorMsg(null);
    }
  }, [open, course, form]);

  const handleFinish = async (values: CopyFormValues) => {
    if (!course) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const payload: CourseCopyRequest = {
        newTitle: values.newTitle.trim(),
        newDisplayCode: values.newDisplayCode.trim().toUpperCase(),
        resetPrice: values.resetPrice,
      };

      const copied = await courseApi.copy(course.id, payload);
      toast.success('Sao chép khóa học thành công!');
      onSuccess?.(copied.id);
      onClose();

      navigate(
        mode === 'admin'
          ? `/admin/courses/${copied.id}`
          : `/instructor/courses/${copied.id}/edit`,
      );
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Sao chép khóa học thất bại';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={
        <span className="inline-flex items-center gap-2">
          <CopyOutlined className="text-blue-600" />
          Sao chép khóa học
        </span>
      }
      okText="Tạo bản sao"
      cancelText="Hủy"
      confirmLoading={submitting}
      onOk={() => form.submit()}
      onCancel={() => {
        if (!submitting) onClose();
      }}
      destroyOnClose
    >
      {course && (
        <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Nguồn: <Text strong>{course.title}</Text>{' '}
          <span className="font-mono text-slate-500">
            ({course.displayCode || course.code})
          </span>
        </div>
      )}

      {errorMsg && (
        <Alert
          type="error"
          showIcon
          className="mb-3"
          message={errorMsg}
        />
      )}

      <Form<CopyFormValues>
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        initialValues={{ resetPrice: false }}
      >
        <Form.Item
          name="newTitle"
          label="Tên khóa học mới"
          rules={[
            { required: true, message: 'Vui lòng nhập tên khóa học mới' },
            { max: 255, message: 'Tối đa 255 ký tự' },
          ]}
        >
          <Input placeholder="VD: IELTS 6.5 - Khóa K12" />
        </Form.Item>

        <Form.Item
          name="newDisplayCode"
          label="Mã hiển thị mới"
          rules={[
            { required: true, message: 'Vui lòng nhập mã hiển thị mới' },
            {
              pattern: /^[A-Za-z0-9_-]{2,32}$/,
              message: 'Chỉ gồm chữ, số, gạch ngang hoặc gạch dưới (2–32 ký tự)',
            },
          ]}
        >
          <Input placeholder="VD: IELTS65-K12" className="font-mono" />
        </Form.Item>

        <Form.Item
          name="resetPrice"
          label="Đặt lại học phí về 0"
          valuePropName="checked"
          className="!mb-0"
        >
          <Switch checkedChildren="Bật" unCheckedChildren="Giữ giá gốc" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default CourseCopyModal;