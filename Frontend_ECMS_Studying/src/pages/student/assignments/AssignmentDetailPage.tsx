import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Input, Modal, Result, Space } from 'antd';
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
  MinusCircleOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SendOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';

import PageContainer from '@/components/common/PageContainer';
import PageLoading from '@/components/feedback/PageLoading';

import { courseApi } from '@/services/api/course';
import { quizAttemptApi } from '@/services/api/course/quizAttemptApi';
import type {
  CourseResourceResponse,
  QuizAttemptResponse,
  QuizQuestionView,
} from '@/services/types/course';

type PageState = 'loading' | 'error' | 'taking' | 'result';
type ResultFilter = 'ALL' | 'CORRECT' | 'WRONG' | 'UNANSWERED';

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

const buildStorageKey = (courseId: number, quizId: number, attemptId: number) =>
  `quiz_answers_${courseId}_${quizId}_${attemptId}`;

const loadSavedAnswers = (
  courseId: number,
  quizId: number,
  attemptId: number,
): Record<string, unknown> => {
  try {
    const raw = localStorage.getItem(buildStorageKey(courseId, quizId, attemptId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const formatTimer = (seconds: number): string => {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const formatDurationText = (seconds?: number | null): string => {
  if (seconds == null || seconds < 0) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}g ${m}p ${s}s`;
  if (m > 0) return `${m}p ${s}s`;
  return `${s}s`;
};

const formatNumber = (val?: number | null): string => {
  if (val == null || Number.isNaN(val)) return '0';
  return Number(val.toFixed(2)).toString();
};

const normalizeCompare = (s: string): string =>
  s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const normalizeAns = (raw: unknown): string[] => {
  if (raw == null) return [];
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v).trim()).filter((s) => s.length > 0);
  }
  const s = String(raw).trim();
  return s ? [s] : [];
};

const hasAnswered = (raw: unknown): boolean => normalizeAns(raw).length > 0;

const getQuestionText = (q: QuizQuestionView): string => {
  const raw = q as unknown as Record<string, unknown>;
  const text = raw.questionText ?? raw.content ?? raw.text;
  return typeof text === 'string' && text.trim() ? text : `Câu hỏi #${q.id}`;
};

const getQuestionExplanation = (q: QuizQuestionView): string | null => {
  const raw = q as unknown as Record<string, unknown>;
  return typeof raw.explanation === 'string' && raw.explanation.trim()
    ? raw.explanation
    : null;
};

const evaluateQuestion = (
  q: QuizQuestionView,
  raw: unknown,
): 'CORRECT' | 'WRONG' | 'UNANSWERED' => {
  const userAns = normalizeAns(raw).map(normalizeCompare);
  if (userAns.length === 0) return 'UNANSWERED';

  const correct = (q.correctAnswer || []).map((s) => normalizeCompare(String(s)));
  if (correct.length === 0) return 'WRONG';

  switch (q.questionType) {
    case 'MULTIPLE_CHOICE': {
      const setU = new Set(userAns);
      const setC = new Set(correct);
      if (setU.size !== setC.size) return 'WRONG';
      return [...setU].every((x) => setC.has(x)) ? 'CORRECT' : 'WRONG';
    }
    case 'SINGLE_CHOICE':
    case 'TRUE_FALSE':
      return userAns[0] === correct[0] ? 'CORRECT' : 'WRONG';
    case 'SHORT_ANSWER':
      return correct.some((c) => c === userAns[0]) ? 'CORRECT' : 'WRONG';
    default:
      return 'WRONG';
  }
};

const questionTypeLabel = (t: string): string => {
  switch (t) {
    case 'SINGLE_CHOICE':
      return 'Một đáp án';
    case 'MULTIPLE_CHOICE':
      return 'Nhiều đáp án';
    case 'TRUE_FALSE':
      return 'Đúng / Sai';
    case 'SHORT_ANSWER':
      return 'Trả lời ngắn';
    default:
      return t;
  }
};

const formatAnswerText = (q: QuizQuestionView, ans: string[]): string => {
  if (!ans.length) return '—';
  if (q.questionType === 'TRUE_FALSE') {
    const first = ans[0].toLowerCase().trim();
    if (first === 'true') return 'Đúng';
    if (first === 'false') return 'Sai';
    return ans[0];
  }
  if (q.questionType === 'MULTIPLE_CHOICE' || q.questionType === 'SINGLE_CHOICE') {
    return ans.join(', ');
  }
  return ans.join(' / ');
};

const canRetry = (
  attempt: QuizAttemptResponse,
  quizMeta: CourseResourceResponse | null,
): boolean => {
  if (!quizMeta) return false;
  if (quizMeta.quizCategory === 'MANDATORY' && attempt.isPassed) return false;
  const maxAttempts = quizMeta.maxAttempts;
  if (maxAttempts == null || maxAttempts <= 0) return true;
  const used = attempt.attemptNumber ?? 1;
  return used < maxAttempts;
};

// ─────────────────────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────────────────────

const AssignmentDetailPage = () => {
  const { courseId: courseIdParam, quizId: quizIdParam } = useParams<{
    courseId: string;
    quizId: string;
  }>();
  const navigate = useNavigate();
  const courseId = Number(courseIdParam);
  const quizId = Number(quizIdParam);

  const [state, setState] = useState<PageState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [courseMeta, setCourseMeta] = useState<{ title: string; code: string } | null>(null);
  const [quizMeta, setQuizMeta] = useState<CourseResourceResponse | null>(null);
  const [attempt, setAttempt] = useState<QuizAttemptResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resultFilter, setResultFilter] = useState<ResultFilter>('ALL');

  const submitRef = useRef<() => void>(() => {});
  const autoSubmittedRef = useRef(false);

  // ─── Bootstrap: load metadata + start attempt ───
  useEffect(() => {
    if (!courseId || !quizId || Number.isNaN(courseId) || Number.isNaN(quizId)) {
      setError('ID khóa học hoặc bài kiểm tra không hợp lệ');
      setState('error');
      return;
    }

    let cancelled = false;
    setState('loading');
    setError(null);
    autoSubmittedRef.current = false;

    (async () => {
      try {
        const course = await courseApi.getById(courseId);
        const quiz = (course.resources || []).find(
          (r) => r.id === quizId && r.resourceType === 'QUIZ',
        );
        if (!quiz) {
          throw new Error('Không tìm thấy bài kiểm tra trong khóa học này');
        }
        if (!cancelled) {
          setCourseMeta({ title: course.title, code: course.code || '' });
          setQuizMeta(quiz);
        }

        const attemptResp = await quizAttemptApi.startAttempt(courseId, quizId);
        if (cancelled) return;

        const restored = loadSavedAnswers(courseId, quizId, attemptResp.id);
        setAttempt(attemptResp);
        setAnswers(restored);
        setState('taking');
      } catch (e: unknown) {
        if (cancelled) return;
        const errObj = e as {
          response?: { status?: number; data?: { message?: string } };
          message?: string;
        };
        const status = errObj?.response?.status;
        const message =
          errObj?.response?.data?.message ||
          errObj?.message ||
          'Không thể bắt đầu làm bài';

        if (status === 409) {
          try {
            const attempts = await quizAttemptApi.getMyAttempts(courseId, quizId);
            const latest = attempts?.[0];
            if (latest) {
              const detail = await quizAttemptApi.getAttemptDetail(
                courseId,
                quizId,
                latest.id,
              );
              if (!cancelled) {
                setAttempt(detail);
                setResultFilter('ALL');
                setState('result');
                return;
              }
            }
          } catch {
            // ignore recovery failure
          }
        }

        setError(message);
        setState('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [courseId, quizId]);

  // ─── Countdown timer ───
  useEffect(() => {
    if (state !== 'taking' || !attempt || !quizMeta?.timeLimit) {
      setTimeLeft(null);
      return;
    }
    const limit = quizMeta.timeLimit;
    if (limit <= 0) {
      setTimeLeft(null);
      return;
    }

    const deadline = dayjs(attempt.startedAt).add(limit, 'minute');
    let timerId: number | undefined;

    const tick = () => {
      const diff = deadline.diff(dayjs(), 'second');
      if (diff <= 0) {
        setTimeLeft(0);
        if (timerId != null) window.clearInterval(timerId);
        if (!autoSubmittedRef.current) {
          autoSubmittedRef.current = true;
          submitRef.current?.();
        }
        return;
      }
      setTimeLeft(diff);
    };

    tick();
    timerId = window.setInterval(tick, 1000);
    return () => {
      if (timerId != null) window.clearInterval(timerId);
    };
  }, [state, attempt, quizMeta?.timeLimit]);

  // ─── Persist answers to localStorage ───
  useEffect(() => {
    if (state !== 'taking' || !attempt) return;
    try {
      localStorage.setItem(
        buildStorageKey(courseId, quizId, attempt.id),
        JSON.stringify(answers),
      );
    } catch {
      // ignore quota errors
    }
  }, [answers, state, attempt, courseId, quizId]);

  // ─── Warn on tab close/refresh ───
  useEffect(() => {
    if (state !== 'taking') return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [state]);

  // ─── Handlers ───
  const handleAnswerChange = (questionId: number, value: unknown) => {
    setAnswers((prev) => ({ ...prev, [String(questionId)]: value }));
  };

  const doSubmit = useCallback(async () => {
    if (!attempt || submitting) return;
    setSubmitting(true);
    try {
      const result = await quizAttemptApi.submitAttempt(
        courseId,
        quizId,
        attempt.id,
        answers,
      );
      try {
        localStorage.removeItem(buildStorageKey(courseId, quizId, attempt.id));
      } catch {
        // ignore
      }
      setAttempt(result);
      setResultFilter('ALL');
      setState('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast.success(
        result.isPassed
          ? 'Chúc mừng! Bạn đã vượt qua bài kiểm tra'
          : 'Đã nộp bài thành công',
      );
    } catch (e: unknown) {
      autoSubmittedRef.current = false;
      const errObj = e as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      toast.error(
        errObj?.response?.data?.message || errObj?.message || 'Nộp bài thất bại',
      );
    } finally {
      setSubmitting(false);
    }
  }, [attempt, submitting, courseId, quizId, answers]);

  submitRef.current = doSubmit;

  const questions = useMemo(() => attempt?.questions || [], [attempt]);

  const answeredCount = useMemo(
    () => questions.filter((q) => hasAnswered(answers[String(q.id)])).length,
    [questions, answers],
  );

  const handleSubmitClick = () => {
    if (submitting) return;
    const total = questions.length;
    const unanswered = total - answeredCount;

    Modal.confirm({
      title: unanswered > 0 ? 'Vẫn còn câu chưa trả lời' : 'Xác nhận nộp bài',
      content:
        unanswered > 0
          ? `Bạn còn ${unanswered}/${total} câu chưa chọn đáp án. Bạn vẫn muốn nộp bài chứ?`
          : 'Sau khi nộp bài bạn sẽ không thể chỉnh sửa đáp án. Tiếp tục?',
      okText: 'Nộp bài',
      cancelText: unanswered > 0 ? 'Làm tiếp' : 'Hủy',
      okButtonProps: { danger: unanswered > 0 },
      onOk: () => void doSubmit(),
    });
  };

  const handleRetry = async () => {
    setState('loading');
    setAnswers({});
    setError(null);
    autoSubmittedRef.current = false;
    try {
      const attemptResp = await quizAttemptApi.startAttempt(courseId, quizId);
      setAttempt(attemptResp);
      setAnswers(loadSavedAnswers(courseId, quizId, attemptResp.id));
      setState('taking');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: unknown) {
      const errObj = e as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      setError(
        errObj?.response?.data?.message ||
          errObj?.message ||
          'Không thể bắt đầu lại',
      );
      setState('error');
    }
  };

  const scrollToQuestion = (questionId: number, ensureVisible?: boolean) => {
    const scroll = () => {
      document
        .getElementById(`quiz-question-${questionId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    if (ensureVisible && resultFilter !== 'ALL') {
      setResultFilter('ALL');
      window.setTimeout(scroll, 60);
    } else {
      scroll();
    }
  };

  // Result breakdown (used in result state)
  const evaluatedQuestions = useMemo(() => {
    if (state !== 'result' || !attempt) return [];
    return questions.map((q, idx) => {
      const userAns = attempt.answers?.[String(q.id)] ?? answers[String(q.id)];
      const status = evaluateQuestion(q, userAns);
      return { index: idx + 1, question: q, userAns, status };
    });
  }, [state, attempt, questions, answers]);

  const resultStats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;
    for (const item of evaluatedQuestions) {
      if (item.status === 'CORRECT') correct++;
      else if (item.status === 'WRONG') wrong++;
      else unanswered++;
    }
    return { total: evaluatedQuestions.length, correct, wrong, unanswered };
  }, [evaluatedQuestions]);

  const filteredResultQuestions = useMemo(() => {
    if (resultFilter === 'ALL') return evaluatedQuestions;
    return evaluatedQuestions.filter((item) => item.status === resultFilter);
  }, [evaluatedQuestions, resultFilter]);

  // ─────────────────────────────────────────────────────────
  // RENDERS
  // ─────────────────────────────────────────────────────────

  if (state === 'loading') {
    return <PageLoading tip="Đang chuẩn bị bài kiểm tra..." />;
  }

  if (state === 'error') {
    return (
      <PageContainer>
        <div className="max-w-3xl mx-auto">
          <button
            type="button"
            onClick={() => navigate('/student/assignments')}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-500 hover:text-slate-900 transition-colors mb-4 bg-transparent border-0 p-0 cursor-pointer"
          >
            <ArrowLeftOutlined className="text-[11px]" />
            Bài tập & Kiểm tra
          </button>

          <div className="rounded-xl border border-slate-200/80 bg-white p-6">
            <Result
              status="error"
              title="Không thể mở bài kiểm tra"
              subTitle={error || 'Đã có lỗi xảy ra'}
              extra={
                <Space>
                  <Button
                    onClick={() => navigate('/student/assignments')}
                    className="!rounded-lg"
                  >
                    Về danh sách
                  </Button>
                  <Button
                    type="primary"
                    onClick={() => window.location.reload()}
                    className="!rounded-lg !shadow-none"
                  >
                    Thử lại
                  </Button>
                </Space>
              }
            />
          </div>
        </div>
      </PageContainer>
    );
  }

  if (!attempt) return null;

  const quizTitle = quizMeta?.title || 'Bài kiểm tra';
  const totalQuestions = questions.length;
  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  // ═════════════ RESULT VIEW ═════════════
  if (state === 'result') {
    const passed = Boolean(attempt.isPassed);
    const score = Number(attempt.score ?? 0);
    const maxScore = Number(attempt.maxScore ?? 0);
    const scorePercent =
      maxScore > 0 ? Math.round((score / maxScore) * 10000) / 100 : 0;
    const passing = attempt.passingScore ?? quizMeta?.passingScore ?? 70;
    const filterTabs: { key: ResultFilter; label: string; count: number }[] = [
      { key: 'ALL', label: 'Tất cả', count: resultStats.total },
      { key: 'CORRECT', label: 'Đúng', count: resultStats.correct },
      { key: 'WRONG', label: 'Sai', count: resultStats.wrong },
      { key: 'UNANSWERED', label: 'Bỏ trống', count: resultStats.unanswered },
    ];

    return (
      <PageContainer>
        <div className="max-w-5xl mx-auto">
          {/* Header */}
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
                  {quizTitle}
                </h1>
                {attempt.attemptNumber && (
                  <span className="inline-flex items-center rounded-md bg-slate-100 border border-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                    Lần #{attempt.attemptNumber}
                    {quizMeta?.maxAttempts ? `/${quizMeta.maxAttempts}` : ''}
                  </span>
                )}
              </div>

              {courseMeta && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-slate-500">
                  <BookOutlined className="text-[12px] text-slate-400" />
                  {courseMeta.code && (
                    <span className="font-mono text-[11.5px]">{courseMeta.code}</span>
                  )}
                  {courseMeta.code && <span className="text-slate-300">·</span>}
                  <span className="truncate">{courseMeta.title}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                icon={<HistoryOutlined />}
                onClick={() =>
                  navigate(
                    `/student/assignments/${courseId}/${quizId}/history?attemptId=${attempt.id}`,
                  )
                }
                className="!rounded-lg font-medium text-slate-700"
              >
                Lịch sử làm bài
              </Button>
              {canRetry(attempt, quizMeta) && (
                <Button
                  type="primary"
                  icon={<ReloadOutlined />}
                  onClick={() => void handleRetry()}
                  className="!rounded-lg !shadow-none font-medium"
                >
                  Làm lại
                </Button>
              )}
            </div>
          </div>

          {/* Summary Card */}
          <div className="mb-5 rounded-xl border border-slate-200/80 bg-white overflow-hidden">
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  className={`mt-0.5 w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${
                    passed
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {passed ? (
                    <CheckCircleFilled className="text-[20px]" />
                  ) : (
                    <CloseCircleFilled className="text-[20px]" />
                  )}
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] font-semibold text-slate-900 m-0">
                      {passed ? 'Đạt yêu cầu bài kiểm tra' : 'Chưa đạt yêu cầu'}
                    </h2>
                    {attempt.status === 'TIMEOUT' && (
                      <span className="text-[11.5px] font-medium text-amber-600">
                        · Tự động nộp khi hết giờ
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-slate-500 m-0 mt-1">
                    {passed
                      ? `Điểm số của bạn đã vượt mức yêu cầu tối thiểu ${formatNumber(passing)}%.`
                      : `Bạn cần đạt tối thiểu ${formatNumber(passing)}% để vượt qua bài kiểm tra này.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-5 sm:gap-6 shrink-0 tabular-nums border-t sm:border-t-0 border-slate-100 pt-3 sm:pt-0">
                <div>
                  <div className="text-[11px] font-medium text-slate-400">Điểm số</div>
                  <div className="text-[20px] font-bold text-slate-900 leading-tight mt-0.5">
                    {formatNumber(score)}
                    <span className="text-[13px] font-normal text-slate-400">
                      /{formatNumber(maxScore)}
                    </span>
                  </div>
                </div>

                <div className="h-8 w-px bg-slate-200/80" />

                <div>
                  <div className="text-[11px] font-medium text-slate-400">Tỷ lệ</div>
                  <div
                    className={`text-[20px] font-bold leading-tight mt-0.5 ${
                      passed ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {formatNumber(scorePercent)}%
                  </div>
                </div>

                {attempt.timeSpent != null && (
                  <>
                    <div className="h-8 w-px bg-slate-200/80" />
                    <div>
                      <div className="text-[11px] font-medium text-slate-400">
                        Thời lượng
                      </div>
                      <div className="text-[16px] font-semibold text-slate-800 leading-tight mt-1">
                        {formatDurationText(attempt.timeSpent)}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Filter + Question Map */}
            <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-col gap-3">
              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/60 p-1 self-start">
                {filterTabs.map((tab) => {
                  const active = resultFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setResultFilter(tab.key)}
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

              {evaluatedQuestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {evaluatedQuestions.map((item) => {
                    const dotClass =
                      item.status === 'CORRECT'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/90 hover:border-emerald-400'
                        : item.status === 'WRONG'
                          ? 'bg-rose-50 text-rose-700 border-rose-200/90 hover:border-rose-400'
                          : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400';
                    return (
                      <button
                        key={item.question.id}
                        type="button"
                        onClick={() => scrollToQuestion(item.question.id, true)}
                        title={`Đi tới Câu ${item.index}`}
                        className={`w-7 h-7 rounded-md border text-[11.5px] font-semibold tabular-nums transition-colors cursor-pointer ${dotClass}`}
                      >
                        {item.index}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Review Questions */}
          <div className="flex flex-col gap-3">
            {filteredResultQuestions.map((item) => (
              <QuestionCard
                key={item.question.id}
                index={item.index}
                question={item.question}
                value={item.userAns}
                onChange={() => {}}
                disabled
                showResult
                evalStatus={item.status}
              />
            ))}
          </div>
        </div>
      </PageContainer>
    );
  }

  // ═════════════ TAKING VIEW ═════════════
  const isUrgent = timeLeft !== null && timeLeft < 60;
  const isWarning = timeLeft !== null && timeLeft >= 60 && timeLeft < 300;

  return (
    <PageContainer>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => navigate('/student/assignments')}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-500 hover:text-slate-900 transition-colors mb-2 bg-transparent border-0 p-0 cursor-pointer"
            >
              <ArrowLeftOutlined className="text-[11px]" />
              Bài tập & Kiểm tra
            </button>

            <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-slate-900 m-0">
              {quizTitle}
            </h1>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-slate-500 tabular-nums">
              {courseMeta && (
                <>
                  <span className="inline-flex items-center gap-1">
                    <BookOutlined className="text-[11.5px] text-slate-400" />
                    {courseMeta.title}
                  </span>
                  <span className="text-slate-300">·</span>
                </>
              )}
              <span className="inline-flex items-center gap-1">
                <QuestionCircleOutlined className="text-[11.5px] text-slate-400" />
                {totalQuestions} câu
              </span>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1">
                <ClockCircleOutlined className="text-[11.5px] text-slate-400" />
                {quizMeta?.timeLimit ? `${quizMeta.timeLimit} phút` : 'Không giới hạn'}
              </span>
              {quizMeta?.passingScore != null && (
                <>
                  <span className="text-slate-300">·</span>
                  <span>Đạt ≥ {quizMeta.passingScore}%</span>
                </>
              )}
              {attempt.attemptNumber && (
                <>
                  <span className="text-slate-300">·</span>
                  <span>
                    Lần #{attempt.attemptNumber}
                    {quizMeta?.maxAttempts ? `/${quizMeta.maxAttempts}` : ''}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Sticky Bar */}
        <div className="lg:hidden sticky top-2 z-20 mb-4 rounded-xl border border-slate-200/90 bg-white/95 backdrop-blur px-3.5 py-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.06)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 tabular-nums">
            {timeLeft !== null && (
              <span
                className={`inline-flex items-center gap-1.5 text-[15px] font-bold ${
                  isUrgent
                    ? 'text-rose-600 animate-pulse'
                    : isWarning
                      ? 'text-amber-600'
                      : 'text-slate-900'
                }`}
              >
                <FieldTimeOutlined />
                {formatTimer(timeLeft)}
              </span>
            )}
            <span className="text-[12.5px] font-medium text-slate-600">
              {answeredCount}/{totalQuestions} câu
            </span>
          </div>

          <Button
            type="primary"
            size="small"
            icon={<SendOutlined />}
            loading={submitting}
            onClick={handleSubmitClick}
            className="!rounded-lg !shadow-none font-medium"
          >
            Nộp bài
          </Button>
        </div>

        {/* Workspace: Questions + Sticky Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5 items-start">
          {/* Left: Question List */}
          <div className="min-w-0 flex flex-col gap-3">
            {questions.map((q, idx) => (
              <QuestionCard
                key={q.id}
                index={idx + 1}
                question={q}
                value={answers[String(q.id)]}
                onChange={(v) => handleAnswerChange(q.id, v)}
              />
            ))}

            {/* Bottom Submit Bar (Mobile & end of scroll) */}
            <div className="mt-2 rounded-xl border border-slate-200/80 bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-[13px] text-slate-600 tabular-nums">
                Đã trả lời{' '}
                <strong className="text-slate-900">
                  {answeredCount}/{totalQuestions}
                </strong>{' '}
                câu hỏi
                {answeredCount < totalQuestions && (
                  <span className="text-slate-400 ml-1.5">
                    (còn {totalQuestions - answeredCount} câu chưa chọn)
                  </span>
                )}
              </div>
              <Button
                type="primary"
                icon={<SendOutlined />}
                loading={submitting}
                onClick={handleSubmitClick}
                className="!rounded-lg !shadow-none !h-9 !px-5 font-medium"
              >
                Nộp bài kiểm tra
              </Button>
            </div>
          </div>

          {/* Right: Sticky Control Rail */}
          <aside className="hidden lg:flex flex-col gap-3 sticky top-4">
            <div className="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
              {/* Timer */}
              {timeLeft !== null && (
                <div
                  className={`px-4 py-3.5 border-b border-slate-100 flex items-center justify-between ${
                    isUrgent ? 'bg-rose-50/70' : isWarning ? 'bg-amber-50/60' : ''
                  }`}
                >
                  <span className="text-[12px] font-medium text-slate-500 inline-flex items-center gap-1.5">
                    <ClockCircleOutlined
                      className={
                        isUrgent
                          ? 'text-rose-600 animate-pulse'
                          : isWarning
                            ? 'text-amber-600'
                            : 'text-slate-400'
                      }
                    />
                    Thời gian còn lại
                  </span>
                  <span
                    className={`text-[18px] font-bold tabular-nums tracking-tight ${
                      isUrgent
                        ? 'text-rose-600'
                        : isWarning
                          ? 'text-amber-600'
                          : 'text-slate-900'
                    }`}
                  >
                    {formatTimer(timeLeft)}
                  </span>
                </div>
              )}

              {/* Progress */}
              <div className="p-4 border-b border-slate-100">
                <div className="flex items-center justify-between text-[12px] mb-2 tabular-nums">
                  <span className="font-medium text-slate-500">Tiến độ làm bài</span>
                  <span className="font-semibold text-slate-900">
                    {answeredCount}/{totalQuestions} ({progressPercent}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Question Navigator Grid */}
              <div className="p-4 border-b border-slate-100">
                <div className="text-[12px] font-medium text-slate-500 mb-2.5">
                  Danh sách câu hỏi
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {questions.map((q, idx) => {
                    const done = hasAnswered(answers[String(q.id)]);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => scrollToQuestion(q.id)}
                        className={`h-8 rounded-md border text-[12px] font-semibold tabular-nums transition-colors cursor-pointer ${
                          done
                            ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" />
                    Đã làm
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm border border-slate-300 bg-white" />
                    Chưa làm
                  </span>
                </div>
              </div>

              {/* Submit Button */}
              <div className="p-4">
                <Button
                  type="primary"
                  block
                  icon={<SendOutlined />}
                  loading={submitting}
                  onClick={handleSubmitClick}
                  className="!rounded-lg !shadow-none !h-9 font-medium"
                >
                  Nộp bài
                </Button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </PageContainer>
  );
};

// ─────────────────────────────────────────────────────────────
// QUESTION CARD
// ─────────────────────────────────────────────────────────────

interface QuestionCardProps {
  index: number;
  question: QuizQuestionView;
  value: unknown;
  onChange: (v: unknown) => void;
  disabled?: boolean;
  showResult?: boolean;
  evalStatus?: 'CORRECT' | 'WRONG' | 'UNANSWERED';
}

const QuestionCard: React.FC<QuestionCardProps> = ({
  index,
  question,
  value,
  onChange,
  disabled,
  showResult,
  evalStatus,
}) => {
  const points = question.points ?? 1;
  const questionText = getQuestionText(question);
  const explanation = getQuestionExplanation(question);
  const correctAns = (question.correctAnswer || []).map((s) => String(s));
  const studentAns = normalizeAns(value);
  const answered = studentAns.length > 0;

  return (
    <article
      id={`quiz-question-${question.id}`}
      className="rounded-xl border border-slate-200/80 bg-white p-5 transition-colors"
    >
      {/* Meta header */}
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-slate-500">
          <span className="font-semibold text-slate-900 tabular-nums">
            Câu {index}
          </span>
          <span className="text-slate-300">·</span>
          <span>{questionTypeLabel(question.questionType)}</span>
          <span className="text-slate-300">·</span>
          <span className="tabular-nums">{formatNumber(points)} điểm</span>
        </div>

        {showResult ? (
          <span
            className={`inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 ${
              evalStatus === 'CORRECT'
                ? 'text-emerald-700'
                : evalStatus === 'WRONG'
                  ? 'text-rose-600'
                  : 'text-slate-400'
            }`}
          >
            {evalStatus === 'CORRECT' && (
              <>
                <CheckCircleFilled className="text-[13px]" />
                Đúng
              </>
            )}
            {evalStatus === 'WRONG' && (
              <>
                <CloseCircleFilled className="text-[13px]" />
                Sai
              </>
            )}
            {evalStatus === 'UNANSWERED' && (
              <>
                <MinusCircleOutlined className="text-[13px]" />
                Bỏ trống
              </>
            )}
          </span>
        ) : (
          <span
            className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium shrink-0 ${
              answered ? 'text-blue-600' : 'text-slate-400'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                answered ? 'bg-blue-600' : 'bg-slate-300'
              }`}
            />
            {answered ? 'Đã trả lời' : 'Chưa trả lời'}
          </span>
        )}
      </div>

      {/* Question text */}
      <div className="text-[14.5px] font-medium text-slate-900 leading-relaxed whitespace-pre-wrap mb-4">
        {questionText}
      </div>

      {/* Options / Input */}
      <QuestionOptions
        question={question}
        value={value}
        studentAns={studentAns}
        correctAns={correctAns}
        onChange={onChange}
        disabled={Boolean(disabled)}
        showResult={Boolean(showResult)}
        evalStatus={evalStatus}
      />

      {/* Explanation (result mode) */}
      {showResult && explanation && (
        <div className="mt-3.5 rounded-r-lg border-l-2 border-blue-500 bg-slate-50/90 px-3.5 py-2.5 text-[12.5px] text-slate-600 leading-relaxed">
          <span className="font-semibold text-slate-800 mr-1.5">Giải thích:</span>
          <span className="whitespace-pre-wrap">{explanation}</span>
        </div>
      )}
    </article>
  );
};

// ─────────────────────────────────────────────────────────────
// OPTION RENDERER
// ─────────────────────────────────────────────────────────────

interface QuestionOptionsProps {
  question: QuizQuestionView;
  value: unknown;
  studentAns: string[];
  correctAns: string[];
  onChange: (v: unknown) => void;
  disabled: boolean;
  showResult: boolean;
  evalStatus?: 'CORRECT' | 'WRONG' | 'UNANSWERED';
}

const QuestionOptions: React.FC<QuestionOptionsProps> = ({
  question,
  value,
  studentAns,
  correctAns,
  onChange,
  disabled,
  showResult,
  evalStatus,
}) => {
  const opts = question.options || [];
  const studentSet = new Set(studentAns.map(normalizeCompare));
  const correctSet = new Set(correctAns.map(normalizeCompare));

  if (question.questionType === 'SHORT_ANSWER') {
    if (showResult) {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div
            className={`rounded-lg border px-3.5 py-2.5 ${
              evalStatus === 'CORRECT'
                ? 'bg-emerald-50/50 border-emerald-200/90'
                : evalStatus === 'WRONG'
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

          {correctAns.length > 0 && (
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/35 px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-emerald-700 mb-1">
                Đáp án đúng
              </div>
              <div className="text-[13.5px] font-medium text-emerald-950">
                {formatAnswerText(question, correctAns)}
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <Input.TextArea
        value={typeof value === 'string' ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="Nhập câu trả lời của bạn..."
        rows={3}
        maxLength={500}
        showCount
        className="!rounded-lg"
      />
    );
  }

  if (
    question.questionType === 'SINGLE_CHOICE' ||
    question.questionType === 'MULTIPLE_CHOICE' ||
    question.questionType === 'TRUE_FALSE'
  ) {
    const isMulti = question.questionType === 'MULTIPLE_CHOICE';
    const items: { value: string; label: string; letter: string }[] =
      question.questionType === 'TRUE_FALSE' && opts.length < 2
        ? [
            { value: 'true', label: 'Đúng', letter: 'T' },
            { value: 'false', label: 'Sai', letter: 'F' },
          ]
        : opts.map((opt, idx) => ({
            value: opt,
            label: opt,
            letter: String.fromCharCode(65 + idx),
          }));

    const handleToggle = (optValue: string) => {
      if (disabled) return;
      if (!isMulti) {
        onChange(optValue);
        return;
      }
      const current = Array.isArray(value) ? (value as string[]) : [];
      if (current.includes(optValue)) {
        onChange(current.filter((v) => v !== optValue));
      } else {
        onChange([...current, optValue]);
      }
    };

    return (
      <div
        className={
          question.questionType === 'TRUE_FALSE'
            ? 'grid grid-cols-1 sm:grid-cols-2 gap-2'
            : 'flex flex-col gap-2'
        }
      >
        {items.map((opt, idx) => {
          const normVal = normalizeCompare(opt.value);
          const isChosen = studentSet.has(normVal);
          const isCorrectOpt = showResult && correctSet.has(normVal);

          let rowClass =
            'border-slate-200/80 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/60';
          let badgeClass = 'bg-slate-100 text-slate-500';

          if (showResult) {
            if (isChosen && isCorrectOpt) {
              rowClass = 'border-emerald-300 bg-emerald-50/55 text-slate-900';
              badgeClass = 'bg-emerald-600 text-white';
            } else if (isChosen && !isCorrectOpt) {
              rowClass = 'border-rose-300 bg-rose-50/55 text-slate-900';
              badgeClass = 'bg-rose-600 text-white';
            } else if (!isChosen && isCorrectOpt) {
              rowClass = 'border-emerald-200 bg-emerald-50/25 text-slate-900';
              badgeClass = 'bg-emerald-100 text-emerald-700';
            } else {
              rowClass = 'border-slate-200/70 bg-white text-slate-600';
            }
          } else if (isChosen) {
            rowClass =
              'border-blue-500 bg-blue-50/50 text-slate-950 shadow-[0_0_0_1px_rgba(59,130,246,0.15)]';
            badgeClass = 'bg-blue-600 text-white';
          }

          return (
            <button
              key={`${question.id}-${idx}`}
              type="button"
              disabled={disabled}
              onClick={() => handleToggle(opt.value)}
              className={`w-full text-left rounded-lg border px-3.5 py-2.5 flex items-start justify-between gap-3 text-[13.5px] transition-all ${rowClass} ${
                disabled ? 'cursor-default' : 'cursor-pointer'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span
                  className={`mt-0.5 w-5 h-5 ${
                    isMulti ? 'rounded-md' : 'rounded-full'
                  } text-[11px] font-semibold inline-flex items-center justify-center shrink-0 transition-colors ${badgeClass}`}
                >
                  {isChosen && !showResult ? (
                    <CheckOutlined className="text-[10px]" />
                  ) : (
                    opt.letter
                  )}
                </span>
                <span className="leading-snug break-words">{opt.label}</span>
              </div>

              {showResult && (
                <div className="flex items-center gap-2 shrink-0 text-[11.5px] font-medium pt-0.5">
                  {isChosen && (
                    <span
                      className={`inline-flex items-center gap-1 ${
                        isCorrectOpt ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {isCorrectOpt ? (
                        <CheckOutlined className="text-[11px]" />
                      ) : (
                        <CloseOutlined className="text-[11px]" />
                      )}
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
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <Alert
      type="warning"
      showIcon
      message={`Loại câu hỏi không được hỗ trợ: ${question.questionType}`}
    />
  );
};

export default AssignmentDetailPage;