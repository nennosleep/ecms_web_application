import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Card,
  Button,
  Input,
  Select,
  Tag,
  Space,
  Empty,
  Popconfirm,
  Tooltip,
  Pagination,
  Spin,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  BookOutlined,
  FileTextOutlined,
  TagOutlined,
  ReloadOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import { questionApi } from '@/services/api/course/questionApi';
import type { QuestionResponse } from '@/services/types/course/question';
import type { QuestionType } from '@/services/types/course/enums';
import type { CourseResourceResponse } from '@/services/types/course';
import QuestionFormModal from './QuestionFormModal';

export interface InstructorCourseOption {
  id: number;
  title: string;
  resources?: CourseResourceResponse[];
}

interface Props {
  accountId: number;
  courses: InstructorCourseOption[];
  defaultCourseId?: number;
}

type QuestionViewMode = 'ALL' | 'BY_COURSE';

const QUESTION_TYPE_BADGE: Record<
  QuestionType,
  { label: string; color: string }
> = {
  SINGLE_CHOICE: { label: 'Một đáp án', color: 'blue' },
  MULTIPLE_CHOICE: { label: 'Nhiều đáp án', color: 'geekblue' },
  TRUE_FALSE: { label: 'Đúng / Sai', color: 'purple' },
  SHORT_ANSWER: { label: 'Trả lời ngắn', color: 'cyan' },
};

const ALL_MODE_FETCH_SIZE = 500;

const InstructorQuestionBank = ({
  accountId,
  courses,
  defaultCourseId,
}: Props) => {
  const [viewMode, setViewMode] = useState<QuestionViewMode>('ALL');
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(
    defaultCourseId ?? courses[0]?.id,
  );

  const [questions, setQuestions] = useState<QuestionResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);

  // Bộ lọc
  const [search, setSearch] = useState('');
  const [questionType, setQuestionType] = useState<string>('ALL');
  const [status, setStatus] = useState<string>('ALL');
  const [hashtag, setHashtag] = useState('');

  // Drawer Thêm / Sửa
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionResponse | null>(
    null,
  );
  const [createTargetCourseId, setCreateTargetCourseId] = useState<
    number | undefined
  >(defaultCourseId ?? courses[0]?.id);

  const requestIdRef = useRef(0);

  // Ổn định danh sách ID khóa học bằng chuỗi primitive để tránh lặp gọi API
  const courseIdsKey = useMemo(
    () => Array.from(new Set(courses.map((c) => c.id))).join(','),
    [courses],
  );

  const courseIds = useMemo(
    () => (courseIdsKey ? courseIdsKey.split(',').map(Number) : []),
    [courseIdsKey],
  );

  useEffect(() => {
    if (!selectedCourseId && courseIds.length > 0) {
      setSelectedCourseId(defaultCourseId ?? courseIds[0]);
    }
    if (!createTargetCourseId && courseIds.length > 0) {
      setCreateTargetCourseId(defaultCourseId ?? courseIds[0]);
    }
  }, [courseIds, defaultCourseId, selectedCourseId, createTargetCourseId]);

  const courseMap = useMemo(() => {
    const map = new Map<number, InstructorCourseOption>();
    courses.forEach((c) => map.set(c.id, c));
    return map;
  }, [courses]);

  const courseSelectOptions = useMemo(
    () => courses.map((c) => ({ value: c.id, label: c.title })),
    [courses],
  );

  const activeCourseForModal = useMemo(() => {
    const targetId = editingQuestion?.courseId ?? createTargetCourseId;
    return targetId ? courseMap.get(targetId) : undefined;
  }, [editingQuestion, createTargetCourseId, courseMap]);

  const fetchQuestions = useCallback(async () => {
    const reqId = ++requestIdRef.current;

    if (!accountId) {
      setQuestions([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    const baseFilterParams = {
      accountId,
      questionType: questionType !== 'ALL' ? questionType : undefined,
      status: status !== 'ALL' ? status : undefined,
      hashtag: hashtag.trim() || undefined,
      search: search.trim() || undefined,
    };

    if (viewMode === 'BY_COURSE') {
      if (!selectedCourseId) {
        setQuestions([]);
        setTotal(0);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const res = await questionApi.searchByLecturer(selectedCourseId, {
          ...baseFilterParams,
          page: page - 1,
          size,
        });
        if (reqId !== requestIdRef.current) return;
        setQuestions(res.content || []);
        setTotal(res.totalElements || 0);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        toast.error(
          (err as { message?: string })?.message ||
            'Không thể tải danh sách câu hỏi',
        );
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
      return;
    }

    // Chế độ ALL: gọi qua từng khóa của giảng viên (khớp route /api/courses/{courseId}/questions/by-lecturer)
    if (courseIds.length === 0) {
      setQuestions([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const results = await Promise.allSettled(
        courseIds.map((cId) =>
          questionApi.searchByLecturer(cId, {
            ...baseFilterParams,
            page: 0,
            size: ALL_MODE_FETCH_SIZE,
          }),
        ),
      );

      if (reqId !== requestIdRef.current) return;

      const fulfilled = results.filter(
        (
          r,
        ): r is PromiseFulfilledResult<
          Awaited<ReturnType<typeof questionApi.searchByLecturer>>
        > => r.status === 'fulfilled',
      );

      if (fulfilled.length === 0) {
        const firstRejected = results.find(
          (r): r is PromiseRejectedResult => r.status === 'rejected',
        );
        throw firstRejected?.reason;
      }

      const uniqueMap = new Map<number, QuestionResponse>();
      for (const item of fulfilled) {
        for (const q of item.value.content || []) {
          if (!uniqueMap.has(q.id)) {
            uniqueMap.set(q.id, q);
          }
        }
      }

      const merged = Array.from(uniqueMap.values());
      const start = (page - 1) * size;
      setQuestions(merged.slice(start, start + size));
      setTotal(merged.length);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      toast.error(
        (err as { message?: string })?.message ||
          'Không thể tải danh sách câu hỏi',
      );
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [
    accountId,
    courseIds,
    viewMode,
    selectedCourseId,
    questionType,
    status,
    hashtag,
    search,
    page,
    size,
  ]);

  useEffect(() => {
    void fetchQuestions();
  }, [fetchQuestions]);

  const handleSwitchMode = (mode: QuestionViewMode) => {
    setViewMode(mode);
    setPage(1);
    if (mode === 'BY_COURSE' && !selectedCourseId && courseIds[0]) {
      setSelectedCourseId(courseIds[0]);
    }
  };

  const handleOpenCreate = () => {
    setEditingQuestion(null);
    const defaultTarget =
      viewMode === 'BY_COURSE'
        ? selectedCourseId
        : (selectedCourseId ?? courseIds[0]);
    setCreateTargetCourseId(defaultTarget);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (q: QuestionResponse) => {
    setEditingQuestion(q);
    setCreateTargetCourseId(q.courseId);
    setDrawerOpen(true);
  };

  const handleDelete = async (q: QuestionResponse) => {
    try {
      await questionApi.delete(q.courseId, q.id);
      toast.success('Đã xóa câu hỏi');
      void fetchQuestions();
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message || 'Xóa câu hỏi thất bại',
      );
    }
  };

  const formatCorrectAnswer = (q: QuestionResponse): string => {
    const list = q.correctAnswer || [];
    if (!list.length) return 'Chưa thiết lập';
    if (q.questionType === 'TRUE_FALSE') {
      return list[0].toLowerCase() === 'true' ? 'Đúng (True)' : 'Sai (False)';
    }
    return list.join(', ');
  };

  return (
    <div className="flex flex-col gap-4">
      <Card
        className="!rounded-xl border-slate-200 shadow-none"
        styles={{ body: { padding: '14px 16px' } }}
        title={
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-semibold text-slate-800 text-[15px]">
              Ngân hàng câu hỏi
            </span>
            <Tag
              color="blue"
              className="!m-0 !rounded-full !text-[11px] font-semibold tabular-nums"
            >
              {total} câu hỏi
            </Tag>
          </div>
        }
        extra={
          <Space size={8}>
            <Tooltip title="Làm mới">
              <Button
                size="small"
                icon={<ReloadOutlined />}
                onClick={() => void fetchQuestions()}
              />
            </Tooltip>
            <Button
              size="small"
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleOpenCreate}
              disabled={courseIds.length === 0}
            >
              Thêm câu hỏi
            </Button>
          </Space>
        }
      >
        {/* Thanh chuyển chế độ hiển thị: Hiện tất cả / Hiện theo khóa */}
        <div className="pb-3 mb-3 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100/90 p-1">
              <button
                type="button"
                onClick={() => handleSwitchMode('ALL')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[12px] font-medium transition-all cursor-pointer ${
                  viewMode === 'ALL'
                    ? 'bg-white text-blue-600 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <AppstoreOutlined className="text-[11.5px]" />
                <span>Hiện tất cả</span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchMode('BY_COURSE')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[12px] font-medium transition-all cursor-pointer ${
                  viewMode === 'BY_COURSE'
                    ? 'bg-white text-blue-600 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UnorderedListOutlined className="text-[11.5px]" />
                <span>Hiện theo khóa</span>
              </button>
            </div>

            {viewMode === 'BY_COURSE' && (
              <Select
                size="small"
                value={selectedCourseId}
                onChange={(val) => {
                  setSelectedCourseId(val);
                  setPage(1);
                }}
                options={courseSelectOptions}
                placeholder="Chọn khóa học"
                className="min-w-[230px]"
                showSearch
                optionFilterProp="label"
              />
            )}
          </div>

          {/* Bộ lọc tìm kiếm */}
          <div className="flex items-center gap-2 flex-wrap">
            <Input
              size="small"
              allowClear
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Tìm nội dung câu hỏi..."
              className="w-[185px]"
            />

            <Input
              size="small"
              allowClear
              value={hashtag}
              onChange={(e) => {
                setHashtag(e.target.value);
                setPage(1);
              }}
              prefix={<TagOutlined className="text-slate-400" />}
              placeholder="Hashtag..."
              className="w-[130px]"
            />

            <Select
              size="small"
              value={questionType}
              onChange={(val) => {
                setQuestionType(val);
                setPage(1);
              }}
              className="min-w-[140px]"
              options={[
                { value: 'ALL', label: 'Tất cả loại' },
                { value: 'SINGLE_CHOICE', label: 'Một đáp án' },
                { value: 'MULTIPLE_CHOICE', label: 'Nhiều đáp án' },
                { value: 'TRUE_FALSE', label: 'Đúng / Sai' },
                { value: 'SHORT_ANSWER', label: 'Trả lời ngắn' },
              ]}
            />

            <Select
              size="small"
              value={status}
              onChange={(val) => {
                setStatus(val);
                setPage(1);
              }}
              className="min-w-[125px]"
              options={[
                { value: 'ALL', label: 'Mọi trạng thái' },
                { value: 'ACTIVE', label: 'Hoạt động' },
                { value: 'INACTIVE', label: 'Tạm ẩn' },
              ]}
            />
          </div>
        </div>

        {/* Danh sách câu hỏi */}
        {loading ? (
          <div className="py-10 flex justify-center">
            <Spin />
          </div>
        ) : questions.length === 0 ? (
          <div className="py-8">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <span className="text-slate-400">
                  {viewMode === 'BY_COURSE' && !selectedCourseId
                    ? 'Hãy chọn một khóa học để xem câu hỏi'
                    : 'Không tìm thấy câu hỏi nào'}
                </span>
              }
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {questions.map((q, index) => {
              const typeMeta = QUESTION_TYPE_BADGE[q.questionType] || {
                label: q.questionType,
                color: 'default',
              };
              const courseInfo = courseMap.get(q.courseId);
              const rowNumber = (page - 1) * size + index + 1;

              return (
                <div
                  key={q.id}
                  className="group rounded-xl border border-slate-200/90 bg-white px-3.5 py-3 transition-all hover:border-blue-300 hover:shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1.5">
                        <span className="text-[11.5px] font-semibold tabular-nums text-slate-400">
                          #{rowNumber}
                        </span>

                        <Tag
                          color={typeMeta.color}
                          className="!m-0 !text-[11px] !rounded-md"
                        >
                          {typeMeta.label}
                        </Tag>

                        <Tag
                          color={q.status === 'ACTIVE' ? 'success' : 'default'}
                          className="!m-0 !text-[11px] !rounded-md"
                        >
                          {q.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm ẩn'}
                        </Tag>

                        <span className="text-[11.5px] font-semibold tabular-nums text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                          {q.points} điểm
                        </span>

                        {/* Khi ở chế độ Hiện tất cả, hiển thị rõ tên khóa học */}
                        {viewMode === 'ALL' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200/80">
                            <BookOutlined className="text-[10px] text-blue-600" />
                            <span>
                              {courseInfo?.title || `Khóa #${q.courseId}`}
                            </span>
                          </span>
                        )}

                        {q.lessonTitle ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                            <FileTextOutlined className="text-[10px]" />
                            <span>{q.lessonTitle}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80">
                            Kho chung khóa
                          </span>
                        )}

                        {q.hashtag && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200/70">
                            <TagOutlined className="text-[10px]" />
                            {q.hashtag}
                          </span>
                        )}
                      </div>

                      <div className="text-[13.5px] font-medium text-slate-800 leading-snug">
                        {q.content}
                      </div>

                      {q.options && q.options.length > 0 && (
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {q.options.map((opt, optIdx) => {
                            const isAns = (q.correctAnswer || []).includes(opt);
                            const letter = String.fromCharCode(65 + optIdx);
                            return (
                              <div
                                key={`${q.id}-opt-${optIdx}`}
                                className={`text-[12px] px-2.5 py-1 rounded-lg border flex items-center gap-1.5 ${
                                  isAns
                                    ? 'border-emerald-300 bg-emerald-50/70 text-emerald-800 font-semibold'
                                    : 'border-slate-100 bg-slate-50/60 text-slate-600'
                                }`}
                              >
                                <span className="font-bold">{letter}.</span>
                                <span className="truncate">{opt}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {(q.questionType === 'TRUE_FALSE' ||
                        q.questionType === 'SHORT_ANSWER') && (
                        <div className="mt-1.5 text-[12px] text-emerald-700 font-medium">
                          Đáp án đúng: {formatCorrectAnswer(q)}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <Tooltip title="Chỉnh sửa">
                        <Button
                          type="text"
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => handleOpenEdit(q)}
                          className="!text-slate-500 hover:!text-blue-600"
                        />
                      </Tooltip>

                      <Popconfirm
                        title="Xóa câu hỏi này?"
                        onConfirm={() => void handleDelete(q)}
                        okText="Xóa"
                        okButtonProps={{ danger: true }}
                        cancelText="Hủy"
                      >
                        <Tooltip title="Xóa">
                          <Button
                            type="text"
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                          />
                        </Tooltip>
                      </Popconfirm>
                    </div>
                  </div>
                </div>
              );
            })}

            {total > 0 && (
              <div className="pt-3 mt-1 border-t border-slate-100 flex justify-end">
                <Pagination
                  size="small"
                  current={page}
                  pageSize={size}
                  total={total}
                  showSizeChanger
                  onChange={(nextPage, nextSize) => {
                    setPage(nextPage);
                    setSize(nextSize);
                  }}
                />
              </div>
            )}
          </div>
        )}
      </Card>

      {activeCourseForModal && (
        <QuestionFormModal
          courseId={activeCourseForModal.id}
          open={drawerOpen}
          question={editingQuestion}
          lessons={activeCourseForModal.resources || []}
          onClose={() => {
            setDrawerOpen(false);
            setEditingQuestion(null);
          }}
          onSuccess={() => void fetchQuestions()}
        />
      )}
    </div>
  );
};

export default InstructorQuestionBank;