import { useEffect, useState } from 'react';
import { Button, Drawer, Space, Tag } from 'antd';
import { ExpandAltOutlined, CompressOutlined } from '@ant-design/icons';
import toast from 'react-hot-toast';

import CourseQuestionList, {
  type CourseFilterOption,
  type ViewMode,
} from '@/components/course/CourseQuestionList';
import { quizApi } from '@/services/api/course';
import type { QuizCreateRequest, QuizResponse } from '@/services/types/course';

type QuizStatusValue = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface QuizPickerTarget extends QuizResponse {
  status?: QuizStatusValue;
  questionIds?: number[];
}

interface Props {
  open: boolean;
  courseId: number;
  accountId?: number;
  courses?: CourseFilterOption[];
  defaultViewMode?: ViewMode;
  quiz: QuizPickerTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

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

const QuizQuestionPickerDrawer = ({
  open,
  courseId,
  accountId,
  courses,
  defaultViewMode = 'ALL',
  quiz,
  onClose,
  onSaved,
}: Props) => {
  const [draftQuestionIds, setDraftQuestionIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window === 'undefined' ? 1280 : window.innerWidth,
  );

  useEffect(() => {
    if (!open || !quiz) return;
    setDraftQuestionIds(normalizeQuestionIds(quiz.questionIds));
    setExpanded(false);
  }, [open, quiz]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const drawerWidth = (() => {
    if (expanded) return 'calc(100vw - 24px)';
    if (viewportWidth < 640) return 'calc(100vw - 16px)';
    if (viewportWidth < 1024) return '86vw';
    return 'min(74vw, 1180px)';
  })();

  const moveDraftQuestion = (index: number, direction: -1 | 1) => {
    setDraftQuestionIds((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeDraftQuestion = (id: number) => {
    setDraftQuestionIds((prev) => prev.filter((item) => item !== id));
  };

  const handleSave = async () => {
    if (!quiz) return;
    setSaving(true);
    try {
      const payload: QuizCreateRequest & {
        status?: QuizStatusValue;
        questionIds?: number[];
      } = {
        title: quiz.title,
        quizType: quiz.quizType,
        passingScore: quiz.passingScore,
        maxAttempts: quiz.maxAttempts,
        timeLimit: quiz.timeLimit,
        totalQuestions: quiz.totalQuestions,
        hashtagFilter: quiz.hashtagFilter,
        shuffleQuestions: quiz.shuffleQuestions,
        status: quiz.status,
        questionIds: draftQuestionIds,
      };
      await quizApi.update(courseId, quiz.id, payload as QuizCreateRequest);
      toast.success(
        `Đã lưu ${draftQuestionIds.length} câu hỏi cố định cho "${quiz.title}"`,
      );
      onSaved();
      onClose();
    } catch (err) {
      toast.error(
        (err as { message?: string })?.message || 'Lưu danh sách câu hỏi thất bại',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      placement="right"
      width={drawerWidth}
      destroyOnClose
      onClose={onClose}
      styles={{
        header: {
          padding: '14px 20px',
          borderBottom: '1px solid #f1f5f9',
        },
        body: {
          padding: '16px 20px 24px',
          overflowY: 'auto',
        },
        footer: {
          padding: '12px 20px',
          borderTop: '1px solid #f1f5f9',
          background: '#fafafa',
        },
      }}
      title={
        <div className="flex items-center justify-between gap-3 pr-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[15px] font-semibold text-slate-900 truncate">
                Chọn câu hỏi cố định
              </span>
              <Tag color="indigo" className="!m-0 !rounded-full !text-[11px]">
                Đã chọn: {draftQuestionIds.length}
              </Tag>
            </div>
            {quiz && (
              <div className="text-[12px] font-normal text-slate-500 truncate mt-0.5">
                {quiz.title}
              </div>
            )}
          </div>

          <Button
            size="small"
            icon={expanded ? <CompressOutlined /> : <ExpandAltOutlined />}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? 'Thu gọn' : 'Mở rộng'}
          </Button>
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[12px] text-slate-500">
            Chuyển trang hoặc lọc vẫn giữ nguyên các câu đã chọn
          </span>
          <Space>
            <Button onClick={onClose} disabled={saving}>
              Hủy
            </Button>
            <Button
              type="primary"
              loading={saving}
              onClick={() => void handleSave()}
            >
              Lưu ({draftQuestionIds.length} câu)
            </Button>
          </Space>
        </div>
      }
    >
      <div className="flex flex-col gap-3.5">
        {quiz && (
          <CourseQuestionList
            courseId={courseId}
            accountId={accountId}
            courses={courses}
            defaultViewMode={defaultViewMode}
            readOnly
            selectionMode
            selectedQuestionIds={draftQuestionIds}
            onSelectionChange={setDraftQuestionIds}
          />
        )}

        {draftQuestionIds.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
            <div className="text-[12px] font-semibold text-slate-600 mb-2">
              Thứ tự câu hỏi cố định ({draftQuestionIds.length}):
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
              {draftQuestionIds.map((id, idx) => (
                <div
                  key={id}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[12px]"
                >
                  <span className="font-semibold text-indigo-600">{idx + 1}.</span>
                  <span className="font-mono text-slate-700">#{id}</span>
                  <Button
                    size="small"
                    type="text"
                    disabled={idx === 0}
                    onClick={() => moveDraftQuestion(idx, -1)}
                    className="!px-1 !h-5"
                  >
                    ↑
                  </Button>
                  <Button
                    size="small"
                    type="text"
                    disabled={idx === draftQuestionIds.length - 1}
                    onClick={() => moveDraftQuestion(idx, 1)}
                    className="!px-1 !h-5"
                  >
                    ↓
                  </Button>
                  <Button
                    size="small"
                    type="text"
                    danger
                    onClick={() => removeDraftQuestion(id)}
                    className="!px-1 !h-5"
                  >
                    ✕
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default QuizQuestionPickerDrawer;