// src/components/student/GuardianReportModal.tsx
// Modal gửi email báo cáo (chuyên cần, học tập, học phí, tổng hợp, tùy chỉnh)
// cho phụ huynh của 1 học viên hoặc gửi hàng loạt theo khóa học.
import { useEffect, useState } from 'react';
import { Alert, Form, Input, Modal, Select } from 'antd';
import toast from 'react-hot-toast';
import { studentApi } from '@/services/api/students';
import type {
  GuardianReportType,
  Student,
  StudentDetail,
} from '@/services/types/student';

interface CourseOption {
  id: number;
  title: string;
  code?: string;
}

interface GuardianReportModalProps {
  open: boolean;
  mode: 'single' | 'bulk';
  student?: Student | StudentDetail | null;
  courses: CourseOption[];
  defaultCourseId?: number;
  onClose: () => void;
}

const REPORT_TYPE_OPTIONS: Array<{ value: GuardianReportType; label: string }> = [
  { value: 'FULL_REPORT', label: 'Báo cáo tổng hợp (Chuyên cần + Học tập + Học phí)' },
  { value: 'ATTENDANCE', label: 'Báo cáo chuyên cần' },
  { value: 'ACADEMIC', label: 'Báo cáo kết quả học tập' },
  { value: 'TUITION', label: 'Báo cáo học phí & công nợ' },
  { value: 'CUSTOM', label: 'Thông báo tùy chỉnh' },
];

interface FormValues {
  courseId?: number;
  reportType: GuardianReportType;
  customSubject?: string;
  customNote?: string;
}

const GuardianReportModal = ({
  open,
  mode,
  student,
  courses,
  defaultCourseId,
  onClose,
}: GuardianReportModalProps) => {
  const [form] = Form.useForm<FormValues>();
  const [submitting, setSubmitting] = useState(false);
  const reportType = Form.useWatch('reportType', form);

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        courseId: mode === 'bulk' ? defaultCourseId : undefined,
        reportType: 'FULL_REPORT',
        customSubject: undefined,
        customNote: undefined,
      });
    }
  }, [open, mode, defaultCourseId, form]);

  const handleFinish = async (values: FormValues) => {
    setSubmitting(true);
    try {
      const payload = {
        reportType: values.reportType,
        customSubject: values.customSubject?.trim() || undefined,
        customNote: values.customNote?.trim() || undefined,
      };

      if (mode === 'single') {
        if (!student) return;
        const res = await studentApi.notifyGuardians(student.id, payload);
        const sentCount = Number(res?.sentCount ?? 0);
        const recipientType = res?.recipientType === 'STUDENT' ? 'học viên' : 'phụ huynh';
        toast.success(`Đã gửi ${sentCount} email báo cáo tới ${recipientType}`);
      } else {
        if (!values.courseId) return;
        const res = await studentApi.notifyBulk({
          courseId: values.courseId,
          ...payload,
        });
        const sentCount = Number(res?.sentCount ?? 0);
        const totalStudents = Number(res?.totalStudents ?? 0);
        const skippedCount = Number(res?.skippedCount ?? 0);
        const failedEmails = Array.isArray(res?.failedEmails) ? res.failedEmails : [];
        toast.success(
          `Đã gửi ${sentCount}/${totalStudents} học viên${skippedCount > 0 ? ` (bỏ qua ${skippedCount})` : ''}`
        );
        if (failedEmails.length > 0) {
          toast.error(`Có ${failedEmails.length} email gửi thất bại`);
        }
      }

      form.resetFields();
      onClose();
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Gửi email báo cáo thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={
        mode === 'single'
          ? `Gửi báo cáo phụ huynh — ${student?.fullName || ''}`
          : 'Gửi email báo cáo hàng loạt theo khóa học'
      }
      open={open}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      onOk={() => form.submit()}
      okText="Gửi email"
      cancelText="Hủy"
      confirmLoading={submitting}
      destroyOnClose
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16, borderRadius: 8 }}
        message={
          mode === 'single'
            ? 'Nếu học viên chưa có email phụ huynh/người giám hộ, hệ thống sẽ tự động gửi sang email của học viên.'
            : 'Email sẽ được gửi tới toàn bộ học viên đang ghi danh trong khóa học đã chọn (tự động gửi sang email học viên nếu thiếu email phụ huynh).'
        }
      />

      <Form form={form} layout="vertical" onFinish={handleFinish}>
        {mode === 'bulk' && (
          <Form.Item
            name="courseId"
            label="Khóa học"
            rules={[{ required: true, message: 'Vui lòng chọn khóa học' }]}
          >
            <Select
              showSearch
              placeholder="Chọn khóa học cần gửi báo cáo"
              optionFilterProp="label"
              options={courses.map((c) => ({
                value: c.id,
                label: c.code ? `${c.title} (${c.code})` : c.title,
              }))}
            />
          </Form.Item>
        )}

        <Form.Item
          name="reportType"
          label="Loại báo cáo"
          rules={[{ required: true, message: 'Vui lòng chọn loại báo cáo' }]}
        >
          <Select options={REPORT_TYPE_OPTIONS} />
        </Form.Item>

        <Form.Item
          name="customSubject"
          label="Tiêu đề email (tùy chọn)"
          rules={
            reportType === 'CUSTOM'
              ? [{ required: true, message: 'Vui lòng nhập tiêu đề email' }]
              : undefined
          }
        >
          <Input placeholder="Để trống để dùng tiêu đề mặc định của hệ thống" />
        </Form.Item>

        <Form.Item name="customNote" label="Nội dung / Ghi chú thêm">
          <Input.TextArea
            rows={4}
            placeholder="Nhập lời nhắn hoặc ghi chú bổ sung gửi kèm trong email..."
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default GuardianReportModal;
