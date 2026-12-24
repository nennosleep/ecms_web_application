// src/components/course/QuizListCard.tsx
import { useCallback, useEffect, useState } from 'react';
import {
  Card,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  InputNumber,
  Switch,
  Select,
  Popconfirm,
  Tooltip,
  Empty,
  Spin,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  ReloadOutlined,
  EyeOutlined,
  EditOutlined,
  CheckSquareOutlined,
  LockOutlined,
  ClockCircleOutlined,
  OrderedListOutlined,
  TrophyOutlined,
  RedoOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import DateDisplay from '@/components/common/DateDisplay';
import InlineEdit from '@/components/common/InlineEdit';
import QuizAttemptsModal from '@/components/course/QuizAttemptsModal';
import QuizQuestionPickerDrawer, {
  type QuizPickerTarget,
} from '@/components/course/QuizQuestionPickerDrawer';
import type { CourseFilterOption } from '@/components/course/CourseQuestionList';

import { quizApi, resourceApi } from '@/services/api/course';
import type {
  QuizResponse,
  QuizCreateRequest,
  ResourceStatus,
} from '@/services/types/course';

type QuizStatusValue = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

interface QuizWithStatus extends QuizPickerTarget {}

interface QuizPayloadWithStatus extends QuizCreateRequest {
  status?: QuizStatusValue;
  questionIds?: number[];
}

interface Props {
  courseId: number;
  accountId?: number;
  courses?: CourseFilterOption[];
  readOnly?: boolean;
}

const QUIZ_STATUS_META: Record<
  QuizStatusValue,
  {
    label: string;
    bgColor: string;
    textColor: string;
    borderColor: string;
    accentColor: string;
    cardBorderHover: string;
  }
> = {
  PUBLISHED: {
    label: 'Đang mở',
    bgColor: '#eaf2ff',
    textColor: '#3b82f6',
    borderColor: '#dbeafe',
    accentColor: '#3b82f6',
    cardBorderHover: 'hover:border-blue-300',
  },
  DRAFT: {
    label: 'Tạm ẩn (Nháp)',
    bgColor: '#f1f5f9',
    textColor: '#475569',
    borderColor: '#e2e8f0',
    accentColor: '#94a3b8',
    cardBorderHover: 'hover:border-slate-400',
  },
  ARCHIVED: {
    label: 'Đã đóng',
    bgColor: '#fef3c7',
    textColor: '#d97706',
    borderColor: '#fde68a',
    accentColor: '#f59e0b',
    cardBorderHover: 'hover:border-amber-300',
  },
};

const normalizeQuestionIds = (raw: unknown): number[] => {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((v) => Number(v))
        .filter((n) => Number.isFinite(n) && n > 0),
    ),
  );
};

const toResourceStatus = (status?: QuizStatusValue): ResourceStatus => {
  if (status === 'ARCHIVED') return 'HIDDEN';
  return (status ?? 'PUBLISHED') as ResourceStatus;
};

const StatusPill = ({ status }: { status: QuizStatusValue }) => {
  const meta = QUIZ_STATUS_META[status];
  return (
    <span
      className="inline-flex items-center px-3 py-1 rounded-xl text-[12.5px] font-medium leading-none select-none"
      style={{
        backgroundColor: meta.bgColor,
        color: meta.textColor,
        border: `1px solid ${meta.borderColor}`,
      }}
    >
      {meta.label}
    </span>
  );
};

const QuizListCard = ({
  courseId,
  accountId,
  courses,
  readOnly = false,
}: Props) => {
  const [data, setData] = useState<QuizWithStatus[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<QuizWithStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<QuizPayloadWithStatus>();

  const [attemptModalOpen, setAttemptModalOpen] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<QuizResponse | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickingQuiz, setPickingQuiz] = useState<QuizWithStatus | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await quizApi.list(courseId);
      setData(res as QuizWithStatus[]);
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message || 'Không tải được danh sách quiz',
      );
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const openCreateModal = () => {
    if (readOnly) return;
    setEditingQuiz(null);
    form.resetFields();
    form.setFieldsValue({
      quizType: 'OPTIONAL',
      status: 'PUBLISHED',
      passingScore: 70,
      totalQuestions: 10,
      shuffleQuestions: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (record: QuizWithStatus) => {
    setEditingQuiz(record);
    form.setFieldsValue({
      title: record.title,
      quizType: record.quizType,
      status: record.status ?? 'PUBLISHED',
      passingScore: record.passingScore,
      maxAttempts: record.maxAttempts,
      timeLimit: record.timeLimit,
      totalQuestions: record.totalQuestions,
      hashtagFilter: record.hashtagFilter,
      shuffleQuestions: record.shuffleQuestions,
    });
    setModalOpen(true);
  };

  const handleSaveModal = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      if (editingQuiz) {
        if (readOnly) {
          await resourceApi.update(courseId, editingQuiz.id, {
            status: toResourceStatus(values.status),
          });
          toast.success('Đã cập nhật trạng thái Quiz');
        } else {
          const existingQuestionIds = normalizeQuestionIds(editingQuiz.questionIds);
          await quizApi.update(
            courseId,
            editingQuiz.id,
            {
              ...(values as QuizCreateRequest),
              questionIds: existingQuestionIds,
            } as QuizCreateRequest,
          );
          toast.success('Cập nhật cấu hình Quiz thành công');
        }
      } else {
        await quizApi.create(courseId, values as QuizCreateRequest);
        toast.success('Tạo Quiz mới thành công');
      }

      setModalOpen(false);
      setEditingQuiz(null);
      form.resetFields();
      void fetchData();
    } catch (err) {
      if ((err as { errorFields?: unknown }).errorFields) return;
      toast.error((err as { message?: string })?.message || 'Lưu Quiz thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (
    record: QuizWithStatus,
    nextStatus: QuizStatusValue,
  ) => {
    if ((record.status || 'PUBLISHED') === nextStatus) return;
    setUpdatingStatusId(record.id);
    try {
      await resourceApi.update(courseId, record.id, {
        status: toResourceStatus(nextStatus),
      });

      toast.success(
        `Đã chuyển "${record.title}" sang ${QUIZ_STATUS_META[nextStatus].label}`,
      );
      setData((prev) =>
        prev.map((q) => (q.id === record.id ? { ...q, status: nextStatus } : q)),
      );
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message || 'Đổi trạng thái Quiz thất bại',
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (readOnly) return;
    try {
      await quizApi.delete(courseId, id);
      toast.success('Đã xóa quiz');
      void fetchData();
    } catch (err) {
      toast.error((err as { message?: string })?.message || 'Xóa thất bại');
    }
  };

  const handleUpdateTitle = async (
    id: number,
    newTitle: string,
    record: QuizWithStatus,
  ) => {
    if (readOnly) return;
    try {
      const payload: QuizPayloadWithStatus = {
        title: newTitle,
        quizType: record.quizType,
        passingScore: record.passingScore,
        maxAttempts: record.maxAttempts,
        timeLimit: record.timeLimit,
        shuffleQuestions: record.shuffleQuestions,
        totalQuestions: record.totalQuestions,
        hashtagFilter: record.hashtagFilter,
        status: record.status,
        questionIds: normalizeQuestionIds(record.questionIds),
      };
      await quizApi.update(courseId, id, payload as QuizCreateRequest);
      toast.success('Đã cập nhật tiêu đề Quiz');
      void fetchData();
    } catch (err) {
      toast.error((err as { message?: string })?.message || 'Cập nhật thất bại');
      throw err;
    }
  };

  const openAttempts = (quiz: QuizResponse) => {
    setSelectedQuiz(quiz);
    setAttemptModalOpen(true);
  };

  const openQuestionPicker = (record: QuizWithStatus) => {
    setPickingQuiz(record);
    setPickerOpen(true);
  };

  return (
    <>
      <Card
        className="!rounded-xl !border-slate-200/90 shadow-none overflow-hidden"
        styles={{
          header: {
            background: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
            padding: '12px 18px',
          },
          body: {
            padding: '18px',
            background: '#f8fafc',
          },
        }}
        title={
          <div className="flex flex-wrap items-center gap-2.5">
            <CheckSquareOutlined className="text-purple-600" />
            <span className="font-semibold text-slate-800 text-[14.5px]">
              Danh sách Quiz
            </span>
            <Tag
              color="purple"
              className="!m-0 !rounded-full !text-[11px] font-semibold tabular-nums"
            >
              {data.length}
            </Tag>

            {readOnly ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[11.5px] font-medium text-slate-600">
                <LockOutlined className="text-[10.5px] text-slate-500" />
                Cố định đề thi • Chỉ cho phép đổi trạng thái mở/ẩn
              </span>
            ) : (
              <span className="text-[12px] font-normal text-slate-400 hidden sm:inline">
                Nhấp đúp vào tên để sửa nhanh
              </span>
            )}
          </div>
        }
        extra={
          <Space size={8}>
            <Button
              size="small"
              icon={<ReloadOutlined />}
              onClick={() => void fetchData()}
              className="!rounded-lg !bg-white"
            >
              Làm mới
            </Button>
            {!readOnly && (
              <Button
                size="small"
                type="primary"
                icon={<PlusOutlined />}
                onClick={openCreateModal}
                className="!rounded-lg font-medium"
              >
                Tạo Quiz
              </Button>
            )}
          </Space>
        }
      >
        <Spin spinning={loading}>
          {data.length === 0 ? (
            <div className="py-10 rounded-xl bg-white border border-dashed border-slate-200">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Chưa có bài kiểm tra nào trong khóa học"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {data.map((record) => {
                const currentStatus: QuizStatusValue = record.status || 'PUBLISHED';
                const statusMeta = QUIZ_STATUS_META[currentStatus];
                const fixedCount = normalizeQuestionIds(record.questionIds).length;
                const accentGradient =
                  record.quizType === 'MANDATORY'
                    ? 'linear-gradient(90deg, #7c3aed 0%, #a855f7 100%)'
                    : `linear-gradient(90deg, ${statusMeta.accentColor} 0%, #38bdf8 100%)`;

                return (
                  <div
                    key={record.id}
                    className={`group relative rounded-xl border border-slate-300/80 bg-white overflow-hidden flex flex-col justify-between gap-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.06)] transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_20px_-6px_rgba(15,23,42,0.12)] ${statusMeta.cardBorderHover}`}
                  >
                    <div
                      className="h-1 w-full shrink-0"
                      style={{ background: accentGradient }}
                    />

                    <div className="px-4 pt-3 flex flex-col justify-between flex-1 gap-3.5">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-xs text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                              #{record.id}
                            </span>
                            <Tag
                              color={
                                record.quizType === 'MANDATORY'
                                  ? 'purple'
                                  : 'default'
                              }
                              className="!m-0 !rounded-full !text-[11px] !font-medium !px-2"
                            >
                              {record.quizType === 'MANDATORY'
                                ? 'Bắt buộc'
                                : 'Tự chọn'}
                            </Tag>
                            {fixedCount > 0 && (
                              <Tag
                                color="indigo"
                                className="!m-0 !rounded-full !text-[10.5px] !px-2"
                              >
                                {fixedCount} cố định
                              </Tag>
                            )}
                          </div>

                          <Tooltip title="Nhấp để đổi trạng thái">
                            <Select<QuizStatusValue>
                              size="small"
                              variant="borderless"
                              value={currentStatus}
                              loading={updatingStatusId === record.id}
                              onChange={(val) =>
                                void handleStatusChange(record, val)
                              }
                              popupMatchSelectWidth={false}
                              className="!p-0 [&_.ant-select-selector]:!p-0 [&_.ant-select-arrow]:!text-slate-400"
                              labelRender={() => (
                                <StatusPill status={currentStatus} />
                              )}
                              options={(
                                Object.keys(
                                  QUIZ_STATUS_META,
                                ) as QuizStatusValue[]
                              ).map((key) => ({
                                value: key,
                                label: <StatusPill status={key} />,
                              }))}
                            />
                          </Tooltip>
                        </div>

                        <div className="min-w-0">
                          {readOnly ? (
                            <div className="font-semibold text-slate-800 text-[14.5px] leading-snug line-clamp-2">
                              {record.title}
                            </div>
                          ) : (
                            <div className="font-semibold text-slate-800 text-[14.5px] leading-snug">
                              <InlineEdit
                                value={record.title}
                                onSave={(newVal) =>
                                  handleUpdateTitle(record.id, newVal, record)
                                }
                              />
                            </div>
                          )}
                          {record.hashtagFilter && (
                            <div className="text-[11px] font-mono text-slate-500 truncate mt-1">
                              #{record.hashtagFilter}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100/80 border border-slate-200/75 p-2.5 text-[12.5px]">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500 inline-flex items-center gap-1">
                            <TrophyOutlined className="text-[11px] text-amber-500" />
                            Điểm đạt
                          </span>
                          <span className="font-semibold text-slate-800 tabular-nums">
                            {record.passingScore !== undefined &&
                            record.passingScore !== null
                              ? `${record.passingScore}%`
                              : '—'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500 inline-flex items-center gap-1">
                            <CheckSquareOutlined className="text-[11px] text-purple-500" />
                            Số câu
                          </span>
                          <span className="font-semibold text-slate-800 tabular-nums">
                            {record.totalQuestions ?? '—'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500 inline-flex items-center gap-1">
                            <RedoOutlined className="text-[11px] text-slate-400" />
                            Lượt làm
                          </span>
                          <span className="text-slate-700 tabular-nums truncate">
                            {record.maxAttempts ?? 'Không giới hạn'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500 inline-flex items-center gap-1">
                            <ClockCircleOutlined className="text-[11px] text-slate-400" />
                            Thời gian
                          </span>
                          <span className="text-slate-700 tabular-nums">
                            {record.timeLimit ? `${record.timeLimit} phút` : '—'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 py-2.5 border-t border-slate-200/70">
                        <span className="text-slate-500 text-[12px]">
                          <DateDisplay value={record.createdAt} />
                        </span>

                        <Space size={4}>
                          <Tooltip title="Lịch sử làm bài của học viên">
                            <Button
                              type="text"
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() => openAttempts(record)}
                              className="!text-slate-500 hover:!text-blue-600 hover:!bg-blue-50"
                            />
                          </Tooltip>

                          {!readOnly && (
                            <Tooltip title="Chọn hàng loạt câu hỏi cố định">
                              <Button
                                type="text"
                                size="small"
                                icon={<OrderedListOutlined />}
                                onClick={() => openQuestionPicker(record)}
                                className="!text-slate-500 hover:!text-purple-600 hover:!bg-purple-50"
                              />
                            </Tooltip>
                          )}

                          <Tooltip
                            title={
                              readOnly
                                ? 'Điều chỉnh trạng thái Quiz'
                                : 'Chỉnh sửa cấu hình Quiz'
                            }
                          >
                            <Button
                              type="text"
                              size="small"
                              icon={<EditOutlined />}
                              onClick={() => openEditModal(record)}
                              className="!text-slate-500 hover:!text-indigo-600 hover:!bg-indigo-50"
                            />
                          </Tooltip>

                          {!readOnly && (
                            <Popconfirm
                              title="Xóa bài kiểm tra này?"
                              description="Dữ liệu đề thi sẽ bị xóa vĩnh viễn."
                              okText="Xóa"
                              cancelText="Hủy"
                              okButtonProps={{ danger: true }}
                              onConfirm={() => void handleDelete(record.id)}
                            >
                              <Tooltip title="Xóa Quiz">
                                <Button
                                  type="text"
                                  size="small"
                                  danger
                                  icon={<DeleteOutlined />}
                                  className="hover:!bg-red-50"
                                />
                              </Tooltip>
                            </Popconfirm>
                          )}
                        </Space>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Spin>
      </Card>

      {/* Modal Tạo / Chỉnh sửa Quiz */}
      <Modal
        title={
          <span className="text-[15.5px] font-bold text-slate-900">
            {editingQuiz
              ? readOnly
                ? 'Điều chỉnh trạng thái Quiz'
                : 'Chỉnh sửa cấu hình Quiz'
              : 'Tạo Quiz mới'}
          </span>
        }
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          setEditingQuiz(null);
        }}
        onOk={() => void handleSaveModal()}
        confirmLoading={submitting}
        okText={editingQuiz ? 'Lưu thay đổi' : 'Tạo Quiz'}
        cancelText="Hủy"
        okButtonProps={{ className: '!rounded-lg font-medium' }}
        cancelButtonProps={{ className: '!rounded-lg' }}
        width={540}
        destroyOnClose
      >
        <Form form={form} layout="vertical" className="mt-3">
          <Form.Item
            name="status"
            label="Trạng thái hiển thị với học viên"
            rules={[{ required: true }]}
          >
            <Select
              options={(Object.keys(QUIZ_STATUS_META) as QuizStatusValue[]).map(
                (key) => ({
                  value: key,
                  label: <StatusPill status={key} />,
                }),
              )}
            />
          </Form.Item>

          <Form.Item
            name="title"
            label="Tiêu đề"
            rules={[{ required: true, message: 'Vui lòng nhập tiêu đề' }]}
          >
            <Input
              maxLength={255}
              disabled={readOnly && !!editingQuiz}
              placeholder="VD: Kiểm tra chương 1"
            />
          </Form.Item>

          <Form.Item
            name="quizType"
            label="Loại Quiz"
            rules={[{ required: true }]}
          >
            <Select
              disabled={readOnly && !!editingQuiz}
              options={[
                { value: 'OPTIONAL', label: 'Tự chọn (OPTIONAL)' },
                { value: 'MANDATORY', label: 'Bắt buộc pass (MANDATORY)' },
              ]}
            />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="passingScore"
              label="Điểm đạt (%)"
              rules={[{ required: true, message: 'Bắt buộc' }]}
            >
              <InputNumber
                min={0}
                max={100}
                disabled={readOnly && !!editingQuiz}
                className="!w-full"
              />
            </Form.Item>
            <Form.Item name="maxAttempts" label="Số lần làm tối đa">
              <InputNumber
                min={1}
                disabled={readOnly && !!editingQuiz}
                className="!w-full"
                placeholder="Không giới hạn"
              />
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="timeLimit" label="Giới hạn thời gian (phút)">
              <InputNumber
                min={0}
                disabled={readOnly && !!editingQuiz}
                className="!w-full"
                placeholder="Không giới hạn"
              />
            </Form.Item>
            <Form.Item
              name="totalQuestions"
              label="Số câu hỏi"
              rules={[{ required: true, message: 'Bắt buộc' }]}
            >
              <InputNumber
                min={1}
                disabled={readOnly && !!editingQuiz}
                className="!w-full"
              />
            </Form.Item>
          </div>

          <Form.Item name="hashtagFilter" label="Hashtag lọc câu hỏi">
            <Input
              maxLength={500}
              disabled={readOnly && !!editingQuiz}
              placeholder="VD: chuong1, grammar (phân cách bằng dấu phẩy)"
            />
          </Form.Item>

          <Form.Item
            name="shuffleQuestions"
            label="Đảo ngẫu nhiên thứ tự câu hỏi"
            valuePropName="checked"
            className="!mb-0"
          >
            <Switch disabled={readOnly && !!editingQuiz} />
          </Form.Item>
        </Form>
      </Modal>

      <QuizQuestionPickerDrawer
        open={pickerOpen}
        courseId={courseId}
        accountId={accountId}
        courses={courses}
        defaultViewMode="ALL"
        quiz={pickingQuiz}
        onClose={() => {
          setPickerOpen(false);
          setPickingQuiz(null);
        }}
        onSaved={() => void fetchData()}
      />

      {selectedQuiz && (
        <QuizAttemptsModal
          open={attemptModalOpen}
          onClose={() => setAttemptModalOpen(false)}
          courseId={courseId}
          quizId={selectedQuiz.id}
          quizTitle={selectedQuiz.title}
        />
      )}
    </>
  );
};

export default QuizListCard;