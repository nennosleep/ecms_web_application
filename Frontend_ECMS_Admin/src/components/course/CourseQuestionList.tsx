import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Card, Table, Tag, Space, Empty, Select, Button, Popconfirm, Tooltip, Input,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined,
  CheckCircleOutlined, CheckSquareOutlined, QuestionCircleOutlined,
  FileTextOutlined, SearchOutlined, TagOutlined, BookOutlined,
  AppstoreOutlined, UnorderedListOutlined, ClearOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TableRowSelection } from 'antd/es/table/interface';
import toast from 'react-hot-toast';

import StatusTag from '@/components/common/StatusTag';
import QuestionFormModal from './QuestionFormModal';
import { questionApi } from '@/services/api/course/questionApi';
import { resourceApi } from '@/services/api/course';
import type { QuestionResponse } from '@/services/types/course/question';
import type { QuestionType } from '@/services/types/course/enums';
import type { CourseResourceResponse } from '@/services/types/course';

export interface CourseFilterOption {
  id: number;
  title: string;
}

export type ViewMode = 'ALL' | 'BY_COURSE';

interface Props {
  courseId: number;
  accountId?: number;
  courses?: CourseFilterOption[];
  defaultViewMode?: ViewMode;
  readOnly?: boolean;
  /** Bật chế độ chọn hàng loạt câu hỏi cố định cho Quiz */
  selectionMode?: boolean;
  selectedQuestionIds?: number[];
  onSelectionChange?: (ids: number[]) => void;
}

const EMPTY_COURSES: CourseFilterOption[] = [];
const EMPTY_IDS: number[] = [];

const QUESTION_TYPE_META: Record<
  QuestionType,
  { label: string; color: string; bg: string; icon: React.ReactNode }
> = {
  SINGLE_CHOICE: {
    label: 'Một đáp án',
    color: '#2563eb',
    bg: '#eff6ff',
    icon: <CheckCircleOutlined />,
  },
  MULTIPLE_CHOICE: {
    label: 'Nhiều đáp án',
    color: '#7c3aed',
    bg: '#f5f3ff',
    icon: <CheckSquareOutlined />,
  },
  TRUE_FALSE: {
    label: 'Đúng / Sai',
    color: '#0891b2',
    bg: '#ecfeff',
    icon: <QuestionCircleOutlined />,
  },
  SHORT_ANSWER: {
    label: 'Trả lời ngắn',
    color: '#d97706',
    bg: '#fffbeb',
    icon: <FileTextOutlined />,
  },
};

const normalizeIds = (ids: Array<number | string>): number[] =>
  Array.from(
    new Set(
      ids
        .map((v) => Number(v))
        .filter((n) => Number.isFinite(n) && n > 0),
    ),
  );

const CourseQuestionList = ({
  courseId,
  accountId,
  courses = EMPTY_COURSES,
  defaultViewMode = 'BY_COURSE',
  readOnly = false,
  selectionMode = false,
  selectedQuestionIds = EMPTY_IDS,
  onSelectionChange,
}: Props) => {
  const [viewMode, setViewMode] = useState<ViewMode>(defaultViewMode);
  const [selectedCourseId, setSelectedCourseId] = useState<number>(courseId);

  const [data, setData] = useState<QuestionResponse[]>([]);
  const [resources, setResources] = useState<CourseResourceResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [typeFilter, setTypeFilter] = useState<QuestionType | undefined>();
  const [keyword, setKeyword] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<QuestionResponse | null>(null);

  const requestIdRef = useRef(0);

  useEffect(() => {
    setSelectedCourseId(courseId);
    setViewMode(defaultViewMode);
    setPage(0);
  }, [courseId, defaultViewMode]);

  const activeCourseId = viewMode === 'BY_COURSE' ? selectedCourseId : courseId;

  const courseNameMap = useMemo(() => {
    const map = new Map<number, string>();
    courses.forEach((c) => map.set(c.id, c.title));
    return map;
  }, [courses]);

  const courseSelectOptions = useMemo(() => {
    const options = courses.map((c) => ({ value: c.id, label: c.title }));
    if (!options.some((o) => o.value === courseId)) {
      options.unshift({ value: courseId, label: `Khóa học #${courseId}` });
    }
    return options;
  }, [courses, courseId]);

  const fetchData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    const trimmedSearch = keyword.trim() || undefined;

    setLoading(true);
    try {
      if (accountId) {
        const res = await questionApi.searchByLecturer(activeCourseId, {
          accountId,
          allCourses: viewMode === 'ALL',
          questionType: typeFilter,
          search: trimmedSearch,
          page,
          size,
        });
        if (reqId !== requestIdRef.current) return;
        setData(res.content || []);
        setTotal(res.totalElements || 0);
      } else {
        const params: Record<string, unknown> = { page, size };
        if (typeFilter) params.questionType = typeFilter;
        if (trimmedSearch) params.search = trimmedSearch;
        const res = await questionApi.search(selectedCourseId, params);
        if (reqId !== requestIdRef.current) return;
        setData(res.content || []);
        setTotal(res.totalElements || 0);
      }
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      toast.error((err as { message?: string })?.message || 'Không tải được câu hỏi');
      setData([]);
      setTotal(0);
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [accountId, activeCourseId, selectedCourseId, viewMode, page, size, typeFilter, keyword]);

  useEffect(() => {
    if (!selectedCourseId) return;
    let cancelled = false;
    resourceApi
      .getTree(selectedCourseId)
      .then((tree) => {
        if (cancelled) return;
        const flat: CourseResourceResponse[] = [];
        const walk = (nodes: CourseResourceResponse[]) => {
          nodes.forEach((n) => {
            flat.push(n);
            if (n.children) walk(n.children as unknown as CourseResourceResponse[]);
          });
        };
        walk(tree as unknown as CourseResourceResponse[]);
        setResources(flat);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedCourseId]);

  const lessonLabelMap = useMemo(() => {
    const chapterMap = new Map(
      resources.filter((r) => r.resourceType === 'CHAPTER').map((c) => [c.id, c.title]),
    );
    const map = new Map<number, string>();
    resources
      .filter((r) => r.resourceType === 'LESSON')
      .forEach((l) => {
        const ch = l.parentId ? chapterMap.get(l.parentId) : undefined;
        map.set(l.id, ch ? `${ch} › ${l.title}` : l.title);
      });
    return map;
  }, [resources]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleDelete = async (record: QuestionResponse) => {
    try {
      await questionApi.delete(record.courseId || activeCourseId, record.id);
      toast.success('Đã xóa câu hỏi');
      if (selectionMode && onSelectionChange) {
        onSelectionChange(selectedQuestionIds.filter((id) => id !== record.id));
      }
      void fetchData();
    } catch (err) {
      toast.error((err as { message?: string })?.message || 'Xóa thất bại');
    }
  };

  const openCreate = () => {
    if (readOnly || selectionMode) return;
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (q: QuestionResponse) => {
    if (readOnly || selectionMode) return;
    setEditing(q);
    setModalOpen(true);
  };

  const rowSelection: TableRowSelection<QuestionResponse> | undefined = useMemo(() => {
    if (!selectionMode) return undefined;

    const currentPageIds = data.map((item) => item.id);
    const currentPageSet = new Set(currentPageIds);

    return {
      selectedRowKeys: selectedQuestionIds,
      preserveSelectedRowKeys: true,
      getCheckboxProps: (record) => ({
        disabled: record.status !== 'ACTIVE' && !selectedQuestionIds.includes(record.id),
      }),
      onChange: (keys) => {
        const normalizedKeys = normalizeIds(keys as Array<number | string>);
        const keptOutsidePage = selectedQuestionIds.filter((id) => !currentPageSet.has(id));
        const selectedOnPage = normalizedKeys.filter((id) => currentPageSet.has(id));
        const ordered = normalizeIds([...keptOutsidePage, ...selectedOnPage]);
        onSelectionChange?.(ordered);
      },
    };
  }, [selectionMode, data, selectedQuestionIds, onSelectionChange]);

  const columns: ColumnsType<QuestionResponse> = [
    {
      title: '#',
      dataIndex: 'id',
      key: 'id',
      width: 68,
      align: 'center',
      render: (id: number) => <span className="text-slate-400 text-[12px] tabular-nums">#{id}</span>,
    },
    {
      title: 'Nội dung câu hỏi',
      dataIndex: 'content',
      key: 'content',
      render: (content: string, record) => {
        const optionCount = Array.isArray(record.options) ? record.options.length : 0;
        const lessonName =
          record.lessonTitle ||
          (record.courseId === selectedCourseId && record.lessonId
            ? lessonLabelMap.get(record.lessonId)
            : undefined);
        const courseLabel =
          (record as QuestionResponse & { courseTitle?: string }).courseTitle ||
          courseNameMap.get(record.courseId) ||
          `Khóa #${record.courseId}`;

        return (
          <div className="flex flex-col gap-1.5 py-0.5 max-w-[540px]">
            <div className="text-[13.5px] font-medium text-slate-800 leading-snug line-clamp-2">
              {content}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {viewMode === 'ALL' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80">
                  <BookOutlined className="text-[10px]" />
                  <span>{courseLabel}</span>
                </span>
              )}

              {record.hashtag && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200/70">
                  <TagOutlined className="text-[10px]" />
                  {record.hashtag}
                </span>
              )}

              {lessonName ? (
                <span
                  title={lessonName}
                  className="inline-flex items-center gap-1 max-w-[260px] truncate text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                >
                  <FileTextOutlined className="text-[10px] shrink-0" />
                  <span className="truncate">{lessonName}</span>
                </span>
              ) : (
                <span className="inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                  Kho chung khóa học
                </span>
              )}

              {optionCount > 0 && (
                <span className="text-[11px] text-slate-400 tabular-nums">
                  • {optionCount} lựa chọn
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Phân loại',
      dataIndex: 'questionType',
      key: 'questionType',
      width: 150,
      render: (t: QuestionType) => {
        const meta = QUESTION_TYPE_META[t] || QUESTION_TYPE_META.SINGLE_CHOICE;
        return (
          <span
            style={{ color: meta.color, backgroundColor: meta.bg }}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-2.5 py-1 rounded-md"
          >
            {meta.icon}
            <span>{meta.label}</span>
          </span>
        );
      },
    },
    {
      title: 'Điểm',
      dataIndex: 'points',
      key: 'points',
      width: 80,
      align: 'center',
      render: (p: number) => (
        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[12.5px] tabular-nums">
          {p}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 125,
      align: 'center',
      render: (s: string) => <StatusTag status={s} />,
    },
    ...(!readOnly && !selectionMode
      ? [
          {
            title: 'Thao tác',
            key: 'actions',
            width: 96,
            align: 'center' as const,
            fixed: 'right' as const,
            render: (_: unknown, record: QuestionResponse) => (
              <Space size={2}>
                <Tooltip title="Chỉnh sửa">
                  <Button
                    type="text"
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => openEdit(record)}
                    className="!text-slate-500 hover:!text-blue-600"
                  />
                </Tooltip>
                <Popconfirm
                  title="Xóa câu hỏi này?"
                  description="Thao tác này không thể hoàn tác"
                  okText="Xóa"
                  cancelText="Hủy"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void handleDelete(record)}
                >
                  <Tooltip title="Xóa">
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                  </Tooltip>
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  const hasFilter = Boolean(typeFilter || keyword.trim());
  const showCreateButton = !readOnly && !selectionMode && !hasFilter;
  const showViewAllButton = Boolean(accountId && viewMode === 'BY_COURSE' && !hasFilter);

  return (
    <>
      <Card
        className="!rounded-xl border-slate-200 shadow-none"
        styles={{ body: { padding: '16px 20px' } }}
        title={
          <div className="flex items-center gap-2">
            <QuestionCircleOutlined className="text-blue-600" />
            <span className="font-semibold text-slate-800 text-[15px]">
              {selectionMode ? 'Chọn câu hỏi từ ngân hàng' : 'Ngân hàng câu hỏi'}
            </span>
            <Tag color="blue" className="!m-0 !rounded-full !text-[11.5px] font-semibold tabular-nums">
              {total}
            </Tag>
            {selectionMode && (
              <Tag color="indigo" className="!m-0 !rounded-full !text-[11.5px] font-semibold tabular-nums">
                Đã chọn: {selectedQuestionIds.length}
              </Tag>
            )}
          </div>
        }
        extra={
          <Space size={8} wrap>
            {selectionMode && selectedQuestionIds.length > 0 && (
              <Button
                size="small"
                icon={<ClearOutlined />}
                onClick={() => onSelectionChange?.([])}
              >
                Bỏ chọn tất cả
              </Button>
            )}
            <Input
              allowClear
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(0);
              }}
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Tìm nội dung, hashtag..."
              className="w-[200px]"
            />
            <Select
              placeholder="Tất cả loại câu hỏi"
              allowClear
              className="w-[175px]"
              value={typeFilter}
              onChange={(val) => {
                setTypeFilter(val);
                setPage(0);
              }}
              options={Object.entries(QUESTION_TYPE_META).map(([value, meta]) => ({
                value,
                label: (
                  <span className="inline-flex items-center gap-1.5 text-[12.5px]">
                    <span style={{ color: meta.color }}>{meta.icon}</span>
                    <span>{meta.label}</span>
                  </span>
                ),
              }))}
            />
            <Tooltip title="Làm mới danh sách">
              <Button icon={<ReloadOutlined />} onClick={() => void fetchData()} />
            </Tooltip>
            {!readOnly && !selectionMode && (
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                Tạo câu hỏi
              </Button>
            )}
          </Space>
        }
      >
        {/* Thanh chuyển 2 chế độ: Hiện theo khóa / Hiện tất cả */}
        {accountId && (
          <div className="mb-3.5 pb-3 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100/90 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('BY_COURSE');
                    setPage(0);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[12px] font-medium transition-all cursor-pointer ${
                    viewMode === 'BY_COURSE'
                      ? 'bg-white text-blue-600 shadow-2xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UnorderedListOutlined className="text-[11.5px]" />
                  <span>Hiện theo khóa</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setViewMode('ALL');
                    setPage(0);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[12px] font-medium transition-all cursor-pointer ${
                    viewMode === 'ALL'
                      ? 'bg-white text-blue-600 shadow-2xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <AppstoreOutlined className="text-[11.5px]" />
                  <span>Hiện tất cả</span>
                </button>
              </div>

              {viewMode === 'BY_COURSE' && courseSelectOptions.length > 1 && (
                <Select
                  value={selectedCourseId}
                  onChange={(val) => {
                    setSelectedCourseId(val);
                    setPage(0);
                  }}
                  options={courseSelectOptions}
                  placeholder="Chọn khóa học"
                  className="min-w-[220px]"
                  showSearch
                  optionFilterProp="label"
                />
              )}
            </div>

            <span className="text-[12px] text-slate-400">
              {viewMode === 'ALL'
                ? 'Đang xem toàn bộ câu hỏi của giảng viên'
                : `Đang lọc theo khóa: ${courseNameMap.get(selectedCourseId) || `#${selectedCourseId}`}`}
            </span>
          </div>
        )}

        {!loading && data.length === 0 ? (
          <div className="py-10">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <span className="text-slate-400">
                  {hasFilter
                    ? 'Không tìm thấy câu hỏi phù hợp với bộ lọc'
                    : viewMode === 'ALL'
                      ? 'Chưa có câu hỏi nào thuộc các khóa học của giảng viên'
                      : 'Chưa có câu hỏi nào trong ngân hàng của khóa học này'}
                </span>
              }
            >
              {(showCreateButton || showViewAllButton) && (
                <Space wrap>
                  {showCreateButton && (
                    <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                      Tạo câu hỏi đầu tiên
                    </Button>
                  )}
                  {showViewAllButton && (
                    <Button
                      onClick={() => {
                        setViewMode('ALL');
                        setPage(0);
                      }}
                    >
                      Xem tất cả câu hỏi của giảng viên
                    </Button>
                  )}
                </Space>
              )}
            </Empty>
          </div>
        ) : (
          <Table<QuestionResponse>
            columns={columns}
            dataSource={data}
            loading={loading}
            rowKey="id"
            rowSelection={rowSelection}
            size="middle"
            scroll={{ x: 'max-content' }}
            pagination={{
              current: page + 1,
              pageSize: size,
              total,
              showSizeChanger: true,
              showTotal: (t) => <span className="text-slate-500 text-[12.5px]">Tổng {t} câu hỏi</span>,
              onChange: (p, s) => {
                setPage(p - 1);
                setSize(s);
              },
            }}
          />
        )}
      </Card>

      {!readOnly && !selectionMode && (
        <QuestionFormModal
          courseId={editing?.courseId ?? activeCourseId}
          open={modalOpen}
          question={editing}
          lessons={resources}
          onClose={() => setModalOpen(false)}
          onSuccess={() => void fetchData()}
        />
      )}
    </>
  );
};

export default CourseQuestionList;