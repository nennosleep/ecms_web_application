import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Empty, Skeleton } from 'antd';
import {
  ArrowLeftOutlined,
  BookOutlined,
  CheckCircleFilled,
  CheckOutlined,
  ClockCircleOutlined,
  CloseCircleFilled,
  CloseOutlined,
  FieldTimeOutlined,
  HistoryOutlined,
  InfoCircleOutlined,
  MinusCircleOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import PageContainer from '@/components/common/PageContainer';
import { courseApi } from '@/services/api/course';
import { quizAttemptApi } from '@/services/api/course/quizAttemptApi';
import type { CourseResourceResponse } from '@/services/types/course';
import type { QuizAttemptResponse } from '@/services/types/course/quizAttempt';

interface NormalizedOption {
  value: string;
  label: string;
  key?: string;
}

interface QuestionViewLike {
  id: number;
  content?: string;
  questionType?: string;
  options?: unknown;
  correctAnswer?: unknown;
  explanation?: string;
  points?: number;
}

type QuestionFilter = 'ALL' | 'CORRECT' | 'WRONG' | 'UNANSWERED';

const QUESTION_TYPE_LABEL: Record<string, string> = {
  SINGLE_CHOICE: 'Một đáp án',
  MULTIPLE_CHOICE: 'Nhiều đáp án',
  TRUE_FALSE: 'Đúng / Sai',
  SHORT_ANSWER: 'Trả lời ngắn',
};

const ATTEMPT_STATUS_LABEL: Record<string, string> = {
  GRADED: 'Đã chấm',
  SUBMITTED: 'Đã nộp',
  TIMEOUT: 'Hết giờ',
  IN_PROGRESS: 'Đang làm',
};

const formatNumber = (val?: number | null): string => {
  if (val == null || Number.isNaN(val)) return '0';
  return Number(val.toFixed(2)).toString();
};

const calcScorePercent = (attempt?: QuizAttemptResponse | null): number | null => {
  if (!attempt || attempt.score == null || !attempt.maxScore || attempt.maxScore <= 0) {
    return null;
  }
  return Math.round((attempt.score / attempt.maxScore) * 10000) / 100;
};

const formatDateTime = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDuration = (seconds?: number | null): string => {
  if (seconds == null || seconds < 0) return '—';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}g ${mins}p ${secs}s`;
  if (mins > 0) return `${mins}p ${secs}s`;
  return `${secs}s`;
};

const normalizeCompare = (s: string): string =>
  s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const normalizeAnswerList = (raw: unknown): string[] => {
  if (raw == null) return [];
  if (Array.isArray(raw)) {
    return raw
      .filter((item) => item != null)
      .map((item) => String(item).trim())
      .filter((s) => s.length > 0);
  }
  const str = String(raw).trim();
  return str ? [str] : [];
};

const parseOptions = (raw: unknown): NormalizedOption[] => {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item, idx) => {
        if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') {
          const val = String(item);
          return { value: val, label: val };
        }
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const key =
            obj.key != null
              ? String(obj.key)
              : obj.id != null
                ? String(obj.id)
                : obj.code != null
                  ? String(obj.code)
                  : undefined;
          const label =
            obj.text != null
              ? String(obj.text)
              : obj.label != null
                ? String(obj.label)
                : obj.content != null
                  ? String(obj.content)
                  : obj.value != null
                    ? String(obj.value)
                    : key ?? `Lựa chọn ${idx + 1}`;
          const value = obj.value != null ? String(obj.value) : key ?? label;
          return { value, label, key };
        }
        return null;
      })
      .filter((x): x is NormalizedOption => x !== null);
  }

  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, unknown>).map(([k, v]) => ({
      key: k,
      value: k,
      label: String(v ?? k),
    }));
  }

  return [];
};

const matchesOption = (opt: NormalizedOption, answerValues: string[]): boolean => {
  if (answerValues.length === 0) return false;
  const targets = new Set(answerValues.map(normalizeCompare));
  const candidates = [opt.value, opt.label, opt.key].filter(
    (x): x is string => Boolean(x),
  );
  return candidates.some((c) => targets.has(normalizeCompare(c)));
};

const evaluateQuestion = (
  question: QuestionViewLike,
  studentAns: string[],
  correctAns: string[],
): 'CORRECT' | 'WRONG' | 'UNANSWERED' | 'UNKNOWN' => {
  if (studentAns.length === 0) return 'UNANSWERED';
  if (correctAns.length === 0) return 'UNKNOWN';

  const type = question.questionType;
  if (type === 'MULTIPLE_CHOICE') {
    const sa = new Set(studentAns.map(normalizeCompare));
    const sc = new Set(correctAns.map(normalizeCompare));
    if (sa.size !== sc.size) return 'WRONG';
    for (const v of sa) {
      if (!sc.has(v)) return 'WRONG';
    }
    return 'CORRECT';
  }

  if (type === 'SHORT_ANSWER') {
    const ans = normalizeCompare(studentAns[0]);
    return correctAns.some((c) => normalizeCompare(c) === ans) ? 'CORRECT' : 'WRONG';
  }

  return normalizeCompare(studentAns[0]) === normalizeCompare(correctAns[0])
    ? 'CORRECT'
    : 'WRONG';
};

export default function QuizHistoryPage() {
  const navigate = useNavigate();
  const { courseId: courseIdParam, quizId: quizIdParam } = useParams<{
    courseId: string;
    quizId: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const courseId = Number(courseIdParam);
  const quizId = Number(quizIdParam);
  const queryAttemptId = Number(searchParams.get('attemptId')) || null;

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [courseMeta, setCourseMeta] = useState<{ title: string; code: string } | null>(null);
  const [quizMeta, setQuizMeta] = useState<CourseResourceResponse | null>(null);
  const [attempts, setAttempts] = useState<QuizAttemptResponse[]>([]);
  const [selectedAttemptId, setSelectedAttemptId] = useState<number | null>(null);
  const [detailCache, setDetailCache] = useState<Record<number, QuizAttemptResponse>>({});
  const [questionFilter, setQuestionFilter] = useState<QuestionFilter>('ALL');

  // Tải thông tin quiz + danh sách các lần làm
  useEffect(() => {
    if (!courseId || !quizId || Number.isNaN(courseId) || Number.isNaN(quizId)) {
      toast.error('Đường dẫn bài kiểm tra không hợp lệ');
      navigate('/student/assignments');
      return;
    }

    let cancelled = false;
    setLoadingList(true);

    Promise.all([
      courseApi.getById(courseId).catch(() => null),
      quizAttemptApi.getMyAttempts(courseId, quizId),
    ])
      .then(([course, attemptList]) => {
        if (cancelled) return;

        if (course) {
          setCourseMeta({ title: course.title, code: course.code || '' });
          const foundQuiz = (course.resources || []).find((r) => r.id === quizId) || null;
          setQuizMeta(foundQuiz);
        }

        const sorted = [...(attemptList || [])].sort(
          (a, b) => b.attemptNumber - a.attemptNumber,
        );
        setAttempts(sorted);

        if (sorted.length > 0) {
          const initial =
            (queryAttemptId && sorted.find((a) => a.id === queryAttemptId)?.id) ||
            sorted[0].id;
          setSelectedAttemptId(initial);
        } else {
          setSelectedAttemptId(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error('Không thể tải lịch sử làm bài');
          console.error(err);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, quizId]);

  // Tải chi tiết lần làm đang chọn (có cache)
  useEffect(() => {
    if (!selectedAttemptId || !courseId || !quizId) return;
    if (detailCache[selectedAttemptId]) return;

    let cancelled = false;
    setLoadingDetail(true);

    quizAttemptApi
      .getAttemptDetail(courseId, quizId, selectedAttemptId)
      .then((detail) => {
        if (cancelled) return;
        setDetailCache((prev) => ({ ...prev, [selectedAttemptId]: detail }));
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error('Không thể tải chi tiết lần làm bài');
          console.error(err);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedAttemptId, courseId, quizId, detailCache]);

  const handleSelectAttempt = (attemptId: number) => {
    setSelectedAttemptId(attemptId);
    setQuestionFilter('ALL');
    setSearchParams({ attemptId: String(attemptId) }, { replace: true });
  };

  const selectedAttempt = useMemo(() => {
    if (!selectedAttemptId) return null;
    return (
      detailCache[selectedAttemptId] ||
      attempts.find((a) => a.id === selectedAttemptId) ||
      null
    );
  }, [selectedAttemptId, detailCache, attempts]);

  const overview = useMemo(() => {
    const finished = attempts.filter(
      (a) => a.status === 'GRADED' || a.status === 'TIMEOUT' || a.status === 'SUBMITTED',
    );
    const inProgress = attempts.find((a) => a.status === 'IN_PROGRESS') || null;
    const hasPassed = finished.some((a) => a.isPassed === true);

    let bestAttempt: QuizAttemptResponse | null = null;
    for (const a of finished) {
      const curPct = calcScorePercent(a) ?? -1;
      const bestPct = calcScorePercent(bestAttempt) ?? -1;
      if (!bestAttempt || curPct > bestPct) {
        bestAttempt = a;
      }
    }

    const passingScore = quizMeta?.passingScore ?? attempts[0]?.passingScore ?? 70;
    const maxAttempts = quizMeta?.maxAttempts ?? null;
    const isMandatoryPassed =
      hasPassed && (quizMeta?.quizCategory || 'OPTIONAL') === 'MANDATORY';
    const isMaxReached =
      maxAttempts != null && attempts.length >= maxAttempts && !inProgress;

    return {
      totalCount: attempts.length,
      inProgress,
      hasPassed,
      bestAttempt,
      bestPercent: calcScorePercent(bestAttempt),
      passingScore,
      maxAttempts,
      canTakeOrContinue: !isMandatoryPassed && !isMaxReached,
    };
  }, [attempts, quizMeta]);

  const questionItems = useMemo(() => {
    if (!selectedAttempt) return [];
    const rawQuestions = (selectedAttempt.questions || []) as unknown as QuestionViewLike[];
    const answersMap = (selectedAttempt.answers || {}) as Record<string, unknown>;
    const isFinished =
      selectedAttempt.status === 'GRADED' || selectedAttempt.status === 'TIMEOUT';

    return rawQuestions.map((q, index) => {
      const studentAns = normalizeAnswerList(answersMap[String(q.id)]);
      const correctAns = isFinished ? normalizeAnswerList(q.correctAnswer) : [];
      const result = isFinished
        ? evaluateQuestion(q, studentAns, correctAns)
        : studentAns.length > 0
          ? 'UNKNOWN'
          : 'UNANSWERED';
      const options = parseOptions(q.options);

      return {
        index: index + 1,
        question: q,
        options,
        studentAns,
        correctAns,
        result,
        isFinished,
      };
    });
  }, [selectedAttempt]);

  const questionStats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;
    for (const item of questionItems) {
      if (item.result === 'CORRECT') correct++;
      else if (item.result === 'WRONG') wrong++;
      else if (item.result === 'UNANSWERED') unanswered++;
    }
    return { total: questionItems.length, correct, wrong, unanswered };
  }, [questionItems]);

  const filteredQuestions = useMemo(() => {
    if (questionFilter === 'ALL') return questionItems;
    return questionItems.filter((item) => item.result === questionFilter);
  }, [questionItems, questionFilter]);

  const handleJumpToQuestion = (questionId: number) => {
    const scroll = () => {
      const el = document.getElementById(`quiz-q-${questionId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const isVisible = filteredQuestions.some((item) => item.question.id === questionId);
    if (!isVisible) {
      setQuestionFilter('ALL');
      window.setTimeout(scroll, 60);
    } else {
      scroll();
    }
  };

  const selectedPercent = calcScorePercent(selectedAttempt);
  const isSelectedFinished =
    selectedAttempt?.status === 'GRADED' || selectedAttempt?.status === 'TIMEOUT';

  const filterTabs: { key: QuestionFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'Tất cả', count: questionStats.total },
    { key: 'CORRECT', label: 'Đúng', count: questionStats.correct },
    { key: 'WRONG', label: 'Sai', count: questionStats.wrong },
    { key: 'UNANSWERED', label: 'Bỏ trống', count: questionStats.unanswered },
  ];

  return (
    <PageContainer>
      <div className="max-w-6xl mx-auto">
        {/* ─── HEADER BAR ─── */}
        <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => navigate('/student/assignments')}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-500 hover:text-slate-900 transition-colors mb-2 bg-transparent border-0 p-0 cursor-pointer"
            >
              <ArrowLeftOutlined className="text-[11px]" />
              Bài tập & Kiểm tra
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-slate-900 m-0">
                {quizMeta?.title || `Lịch sử làm bài #${quizId}`}
              </h1>
              {quizMeta?.quizCategory && (
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium border ${
                    quizMeta.quizCategory === 'MANDATORY'
                      ? 'bg-violet-50 text-violet-700 border-violet-200/70'
                      : 'bg-slate-100 text-slate-600 border-slate-200/80'
                  }`}
                >
                  {quizMeta.quizCategory === 'MANDATORY' ? 'Bắt buộc' : 'Tự chọn'}
                </span>
              )}
            </div>

            {courseMeta && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-slate-500">
                <BookOutlined className="text-[12px] text-slate-400" />
                {courseMeta.code && (
                  <span className="font-mono text-[11.5px] text-slate-500">
                    {courseMeta.code}
                  </span>
                )}
                {courseMeta.code && <span className="text-slate-300">·</span>}
                <span className="truncate">{courseMeta.title}</span>
              </div>
            )}
          </div>

          {overview.canTakeOrContinue && (
            <Button
              type="primary"
              icon={overview.inProgress ? <PlayCircleOutlined /> : <ReloadOutlined />}
              onClick={() => navigate(`/student/assignments/${courseId}/${quizId}`)}
              className="!rounded-lg !h-9 !px-4 !shadow-none font-medium shrink-0"
            >
              {overview.inProgress
                ? 'Tiếp tục làm bài'
                : attempts.length > 0
                  ? 'Làm bài lại'
                  : 'Bắt đầu làm bài'}
            </Button>
          )}
        </div>

        {/* ─── UNIFIED METRIC STRIP ─── */}
        <div className="mb-6 rounded-xl border border-slate-200/80 bg-white grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70">
          <div className="px-4 py-3.5">
            <div className="text-[11.5px] font-medium text-slate-500">Kết quả chung</div>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  overview.hasPassed
                    ? 'bg-emerald-500'
                    : overview.inProgress
                      ? 'bg-amber-500'
                      : overview.totalCount > 0
                        ? 'bg-rose-500'
                        : 'bg-slate-300'
                }`}
              />
              <span className="text-[15px] font-semibold text-slate-900">
                {loadingList
                  ? '—'
                  : overview.hasPassed
                    ? 'Đã đạt'
                    : overview.inProgress
                      ? 'Đang làm dở'
                      : overview.totalCount > 0
                        ? 'Chưa đạt'
                        : 'Chưa làm'}
              </span>
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11.5px] font-medium text-slate-500">Điểm cao nhất</div>
            <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[16px] font-semibold text-slate-900">
                {loadingList
                  ? '—'
                  : overview.bestAttempt
                    ? `${formatNumber(overview.bestAttempt.score)}/${formatNumber(overview.bestAttempt.maxScore)}`
                    : '—'}
              </span>
              {!loadingList && overview.bestPercent != null && (
                <span className="text-[12px] font-medium text-slate-400">
                  ({formatNumber(overview.bestPercent)}%)
                </span>
              )}
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11.5px] font-medium text-slate-500">Số lượt đã làm</div>
            <div className="mt-1 text-[16px] font-semibold text-slate-900 tabular-nums">
              {loadingList
                ? '—'
                : overview.maxAttempts
                  ? `${overview.totalCount} / ${overview.maxAttempts} lượt`
                  : `${overview.totalCount} lượt`}
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="text-[11.5px] font-medium text-slate-500">Yêu cầu đạt</div>
            <div className="mt-1 flex items-baseline gap-2 tabular-nums">
              <span className="text-[16px] font-semibold text-slate-900">
                {loadingList ? '—' : `${formatNumber(overview.passingScore)}%`}
              </span>
              {!loadingList && quizMeta?.timeLimit ? (
                <span className="text-[12px] text-slate-400 inline-flex items-center gap-1">
                  <ClockCircleOutlined className="text-[11px]" />
                  {quizMeta.timeLimit} phút
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* ─── MAIN WORKSPACE ─── */}
        {loadingList ? (
          <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-5">
            <div className="rounded-xl border border-slate-200/80 bg-white p-4">
              <Skeleton active paragraph={{ rows: 6 }} />
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-5">
              <Skeleton active paragraph={{ rows: 10 }} />
            </div>
          </div>
        ) : attempts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white py-16 px-4">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-[14.5px] font-semibold text-slate-800">
                    Chưa có lượt làm bài nào
                  </span>
                  <span className="text-[13px] text-slate-500">
                    Hoàn thành bài kiểm tra để xem lại chi tiết điểm số và đáp án tại đây.
                  </span>
                  <Button
                    type="primary"
                    onClick={() => navigate(`/student/assignments/${courseId}/${quizId}`)}
                    className="mt-3 !rounded-lg !shadow-none"
                  >
                    Vào làm bài ngay
                  </Button>
                </div>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-5 items-start">
            {/* ─── SIDEBAR: LỊCH SỬ CÁC LẦN LÀM ─── */}
            <aside className="rounded-xl border border-slate-200/80 bg-white lg:sticky lg:top-4 overflow-hidden">
              <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-slate-700 inline-flex items-center gap-1.5">
                  <HistoryOutlined className="text-slate-400 text-[12px]" />
                  Lịch sử lượt làm
                </span>
                <span className="text-[11.5px] font-medium text-slate-400 tabular-nums">
                  {attempts.length}
                </span>
              </div>

              <div className="p-1.5 space-y-1 max-h-[70vh] overflow-y-auto">
                {attempts.map((att) => {
                  const isSelected = att.id === selectedAttemptId;
                  const pct = calcScorePercent(att);
                  const isFinished = att.status === 'GRADED' || att.status === 'TIMEOUT';

                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => handleSelectAttempt(att.id)}
                      className={`w-full text-left rounded-lg px-3 py-2.5 border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900/[0.04] border-slate-300/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                          : 'bg-transparent border-transparent hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[13.5px] font-semibold ${
                            isSelected ? 'text-slate-950' : 'text-slate-800'
                          }`}
                        >
                          Lần #{att.attemptNumber}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium ${
                            isFinished
                              ? att.isPassed
                                ? 'text-emerald-700'
                                : 'text-rose-600'
                              : 'text-amber-600'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isFinished
                                ? att.isPassed
                                  ? 'bg-emerald-500'
                                  : 'bg-rose-500'
                                : 'bg-amber-500'
                            }`}
                          />
                          {isFinished
                            ? att.isPassed
                              ? 'Đạt'
                              : 'Chưa đạt'
                            : ATTEMPT_STATUS_LABEL[att.status] || att.status}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center justify-between text-[12px] tabular-nums">
                        {isFinished ? (
                          <span className="font-medium text-slate-700">
                            {formatNumber(att.score)}/{formatNumber(att.maxScore)}đ
                            {pct != null && (
                              <span className="text-slate-400 font-normal ml-1">
                                · {formatNumber(pct)}%
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-400">Chưa nộp bài</span>
                        )}

                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <FieldTimeOutlined className="text-[10.5px]" />
                          {formatDuration(att.timeSpent)}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                        <span>
                          {att.submittedAt
                            ? formatDateTime(att.submittedAt)
                            : formatDateTime(att.startedAt)}
                        </span>
                        {att.status === 'TIMEOUT' && (
                          <span className="text-amber-600 font-medium">Hết giờ</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* ─── DETAIL PANEL ─── */}
            <section className="min-w-0 flex flex-col gap-4">
              {loadingDetail && !detailCache[selectedAttemptId ?? -1] ? (
                <div className="rounded-xl border border-slate-200/80 bg-white p-5">
                  <Skeleton active paragraph={{ rows: 10 }} />
                </div>
              ) : selectedAttempt ? (
                <>
                  {/* Attempt Summary & Controls */}
                  <div className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
                    <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[16px] font-semibold text-slate-900 m-0">
                            Lần làm #{selectedAttempt.attemptNumber}
                          </h2>

                          {isSelectedFinished ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${
                                selectedAttempt.isPassed
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {selectedAttempt.isPassed ? (
                                <CheckOutlined className="text-[10px]" />
                              ) : (
                                <CloseOutlined className="text-[10px]" />
                              )}
                              {selectedAttempt.isPassed ? 'Đạt yêu cầu' : 'Chưa đạt'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-amber-50 text-amber-700 px-2.5 py-0.5 text-[11.5px] font-medium">
                              {ATTEMPT_STATUS_LABEL[selectedAttempt.status] ||
                                selectedAttempt.status}
                            </span>
                          )}

                          {selectedAttempt.status === 'TIMEOUT' && (
                            <span className="text-[11.5px] text-amber-600 font-medium">
                              · Tự động nộp khi hết giờ
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-slate-500 tabular-nums">
                          <span>Bắt đầu {formatDateTime(selectedAttempt.startedAt)}</span>
                          {selectedAttempt.submittedAt && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span>Nộp {formatDateTime(selectedAttempt.submittedAt)}</span>
                            </>
                          )}
                          <span className="text-slate-300">·</span>
                          <span>Thời lượng {formatDuration(selectedAttempt.timeSpent)}</span>
                        </div>
                      </div>

                      {isSelectedFinished && (
                        <div className="sm:text-right shrink-0">
                          <div className="flex sm:justify-end items-baseline gap-1.5 tabular-nums">
                            <span className="text-[22px] font-bold tracking-tight text-slate-900">
                              {formatNumber(selectedAttempt.score)}
                            </span>
                            <span className="text-[13px] font-medium text-slate-400">
                              / {formatNumber(selectedAttempt.maxScore)}đ
                            </span>
                          </div>
                          {selectedPercent != null && (
                            <div className="mt-1.5 flex sm:justify-end items-center gap-2">
                              <div className="w-24 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    selectedAttempt.isPassed
                                      ? 'bg-emerald-500'
                                      : 'bg-rose-500'
                                  }`}
                                  style={{
                                    width: `${Math.min(100, Math.max(0, selectedPercent))}%`,
                                  }}
                                />
                              </div>
                              <span
                                className={`text-[12px] font-semibold tabular-nums ${
                                  selectedAttempt.isPassed
                                    ? 'text-emerald-700'
                                    : 'text-rose-600'
                                }`}
                              >
                                {formatNumber(selectedPercent)}%
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {selectedAttempt.status === 'IN_PROGRESS' ? (
                      <div className="px-5 py-3 bg-amber-50/60 border-t border-amber-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <span className="text-[12.5px] text-amber-800 inline-flex items-center gap-2">
                          <InfoCircleOutlined />
                          Lượt này chưa nộp nên chưa có điểm và đáp án đúng.
                        </span>
                        <Button
                          size="small"
                          type="primary"
                          icon={<PlayCircleOutlined />}
                          onClick={() =>
                            navigate(`/student/assignments/${courseId}/${quizId}`)
                          }
                          className="!rounded-lg !shadow-none !bg-amber-500 hover:!bg-amber-600 shrink-0"
                        >
                          Tiếp tục làm bài
                        </Button>
                      </div>
                    ) : (
                      <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-col gap-3">
                        {/* Filter Pills */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/60 p-1">
                            {filterTabs.map((tab) => {
                              const active = questionFilter === tab.key;
                              return (
                                <button
                                  key={tab.key}
                                  type="button"
                                  onClick={() => setQuestionFilter(tab.key)}
                                  className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-all border-0 cursor-pointer inline-flex items-center gap-1.5 ${
                                    active
                                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                                      : 'bg-transparent text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  <span>{tab.label}</span>
                                  <span
                                    className={`text-[11px] tabular-nums ${
                                      active ? 'text-slate-500' : 'text-slate-400'
                                    }`}
                                  >
                                    {tab.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Quick Question Map */}
                        {questionItems.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {questionItems.map((item) => {
                              const dotStyle =
                                item.result === 'CORRECT'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/90 hover:border-emerald-400'
                                  : item.result === 'WRONG'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200/90 hover:border-rose-400'
                                    : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400';
                              return (
                                <button
                                  key={item.question.id}
                                  type="button"
                                  onClick={() => handleJumpToQuestion(item.question.id)}
                                  title={`Đi tới Câu ${item.index}`}
                                  className={`w-7 h-7 rounded-md border text-[11.5px] font-semibold tabular-nums transition-colors cursor-pointer ${dotStyle}`}
                                >
                                  {item.index}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Question Review List */}
                  {filteredQuestions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12">
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="Không có câu hỏi nào khớp bộ lọc này"
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {filteredQuestions.map((item) => {
                        const {
                          index,
                          question,
                          options,
                          studentAns,
                          correctAns,
                          result,
                          isFinished,
                        } = item;
                        const isShortAnswer = question.questionType === 'SHORT_ANSWER';

                        return (
                          <article
                            id={`quiz-q-${question.id}`}
                            key={question.id}
                            className="rounded-xl border border-slate-200/80 bg-white p-5 transition-colors"
                          >
                            {/* Meta Header */}
                            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-slate-500">
                                <span className="font-semibold text-slate-900 tabular-nums">
                                  Câu {index}
                                </span>
                                {question.questionType && (
                                  <>
                                    <span className="text-slate-300">·</span>
                                    <span>
                                      {QUESTION_TYPE_LABEL[question.questionType] ||
                                        question.questionType}
                                    </span>
                                  </>
                                )}
                                {question.points != null && (
                                  <>
                                    <span className="text-slate-300">·</span>
                                    <span className="tabular-nums">
                                      {formatNumber(question.points)} điểm
                                    </span>
                                  </>
                                )}
                              </div>

                              {isFinished && (
                                <span
                                  className={`inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 ${
                                    result === 'CORRECT'
                                      ? 'text-emerald-700'
                                      : result === 'WRONG'
                                        ? 'text-rose-600'
                                        : 'text-slate-400'
                                  }`}
                                >
                                  {result === 'CORRECT' && (
                                    <>
                                      <CheckCircleFilled className="text-[13px]" />
                                      Đúng
                                    </>
                                  )}
                                  {result === 'WRONG' && (
                                    <>
                                      <CloseCircleFilled className="text-[13px]" />
                                      Sai
                                    </>
                                  )}
                                  {result === 'UNANSWERED' && (
                                    <>
                                      <MinusCircleOutlined className="text-[13px]" />
                                      Bỏ trống
                                    </>
                                  )}
                                </span>
                              )}
                            </div>

                            {/* Question Content */}
                            <div className="text-[14.5px] font-medium text-slate-900 leading-relaxed whitespace-pre-wrap mb-4">
                              {question.content || `Câu hỏi #${question.id}`}
                            </div>

                            {/* Options / Answer */}
                            {isShortAnswer || options.length === 0 ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div
                                  className={`rounded-lg border px-3.5 py-2.5 ${
                                    result === 'CORRECT'
                                      ? 'bg-emerald-50/50 border-emerald-200/90'
                                      : result === 'WRONG'
                                        ? 'bg-rose-50/50 border-rose-200/90'
                                        : 'bg-slate-50/70 border-slate-200/80'
                                  }`}
                                >
                                  <div className="text-[11px] font-medium text-slate-500 mb-1">
                                    Câu trả lời của bạn
                                  </div>
                                  <div className="text-[13.5px] font-medium text-slate-900">
                                    {studentAns.length > 0 ? (
                                      studentAns.join(', ')
                                    ) : (
                                      <span className="italic font-normal text-slate-400">
                                        Không trả lời
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {isFinished && correctAns.length > 0 && (
                                  <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/35 px-3.5 py-2.5">
                                    <div className="text-[11px] font-medium text-emerald-700 mb-1">
                                      Đáp án đúng
                                    </div>
                                    <div className="text-[13.5px] font-medium text-emerald-950">
                                      {correctAns.join(' / ')}
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="flex flex-col gap-1.5">
                                {options.map((opt, optIdx) => {
                                  const isChosen = matchesOption(opt, studentAns);
                                  const isCorrectOpt =
                                    isFinished && matchesOption(opt, correctAns);

                                  let rowClass =
                                    'border-slate-200/70 bg-white text-slate-700';
                                  if (isChosen && isCorrectOpt) {
                                    rowClass =
                                      'border-emerald-300 bg-emerald-50/55 text-slate-900';
                                  } else if (isChosen && isFinished && !isCorrectOpt) {
                                    rowClass =
                                      'border-rose-300 bg-rose-50/55 text-slate-900';
                                  } else if (!isChosen && isCorrectOpt) {
                                    rowClass =
                                      'border-emerald-200 bg-emerald-50/25 text-slate-900';
                                  } else if (isChosen && !isFinished) {
                                    rowClass =
                                      'border-blue-300 bg-blue-50/50 text-slate-900';
                                  }

                                  const letter =
                                    opt.key || String.fromCharCode(65 + optIdx);

                                  return (
                                    <div
                                      key={`${question.id}-${opt.value}-${optIdx}`}
                                      className={`rounded-lg border px-3.5 py-2.5 flex items-start justify-between gap-3 text-[13.5px] ${rowClass}`}
                                    >
                                      <div className="flex items-start gap-2.5 min-w-0">
                                        <span
                                          className={`mt-0.5 w-5 h-5 rounded-md text-[11px] font-semibold inline-flex items-center justify-center shrink-0 ${
                                            isChosen && isCorrectOpt
                                              ? 'bg-emerald-600 text-white'
                                              : isChosen && isFinished && !isCorrectOpt
                                                ? 'bg-rose-600 text-white'
                                                : isCorrectOpt
                                                  ? 'bg-emerald-100 text-emerald-700'
                                                  : isChosen
                                                    ? 'bg-blue-600 text-white'
                                                    : 'bg-slate-100 text-slate-500'
                                          }`}
                                        >
                                          {letter.length <= 2 ? letter : optIdx + 1}
                                        </span>
                                        <span className="leading-snug break-words">
                                          {opt.label}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-2 shrink-0 text-[11.5px] font-medium pt-0.5">
                                        {isChosen && (
                                          <span
                                            className={`inline-flex items-center gap-1 ${
                                              isFinished
                                                ? isCorrectOpt
                                                  ? 'text-emerald-700'
                                                  : 'text-rose-600'
                                                : 'text-blue-600'
                                            }`}
                                          >
                                            {isFinished ? (
                                              isCorrectOpt ? (
                                                <CheckOutlined className="text-[11px]" />
                                              ) : (
                                                <CloseOutlined className="text-[11px]" />
                                              )
                                            ) : null}
                                            Bạn chọn
                                          </span>
                                        )}
                                        {isCorrectOpt && !isChosen && (
                                          <span className="inline-flex items-center gap-1 text-emerald-700">
                                            <CheckOutlined className="text-[11px]" />
                                            Đáp án đúng
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Explanation */}
                            {isFinished && question.explanation && (
                              <div className="mt-3.5 rounded-r-lg border-l-2 border-blue-500 bg-slate-50/90 px-3.5 py-2.5 text-[12.5px] text-slate-600 leading-relaxed">
                                <span className="font-semibold text-slate-800 mr-1.5">
                                  Giải thích:
                                </span>
                                <span className="whitespace-pre-wrap">
                                  {question.explanation}
                                </span>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : null}
            </section>
          </div>
        )}
      </div>
    </PageContainer>
  );
}