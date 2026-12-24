import { useEffect, useState, useMemo, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Col,
  Row,
  Skeleton,
  Button,
  Tag,
  Empty,
  Input,
  Select,
  Segmented,
} from 'antd';
import {
  FileDoneOutlined,
  ClockCircleOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  BookOutlined,
  LockOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  TrophyOutlined,
  ArrowRightOutlined,
  FilterOutlined,
  ReloadOutlined,
  PlayCircleOutlined,
  EyeOutlined,
  HistoryOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import { enrollmentApi } from '@/services/api/enrollment';
import { courseApi } from '@/services/api/course';
import { quizAttemptApi } from '@/services/api/course/quizAttemptApi';
import type { EnrollmentResponse } from '@/services/types/enrollment';
import type { CourseResourceResponse } from '@/services/types/course';
import type { QuizAttemptResponse } from '@/services/types/course/quizAttempt';

interface QuizResultSummary {
  totalAttempts: number;
  finishedCount: number;
  hasPassed: boolean;
  inProgressAttempt?: QuizAttemptResponse;
  displayAttempt?: QuizAttemptResponse;
  scorePercent: number | null;
}

interface QuizWithCourse extends CourseResourceResponse {
  courseId: number;
  courseTitle: string;
  courseCode: string;
  enrollmentStatus: EnrollmentResponse['status'];
  result?: QuizResultSummary;
}

type ResultFilter = 'ALL' | 'NOT_STARTED' | 'IN_PROGRESS' | 'PASSED' | 'FAILED';

const ENROLLMENT_STATUS_META: Record<
  string,
  { label: string; dotColor: string; pillClass: string }
> = {
  ACTIVE: {
    label: 'Đang học',
    dotColor: '#2563eb',
    pillClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
  },
  COMPLETED: {
    label: 'Hoàn thành',
    dotColor: '#10b981',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  PENDING: {
    label: 'Chờ khai giảng',
    dotColor: '#f59e0b',
    pillClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  RESERVED: {
    label: 'Bảo lưu',
    dotColor: '#64748b',
    pillClass: 'bg-slate-100 text-slate-600 border-slate-200/80',
  },
  TERMINATED: {
    label: 'Chấm dứt ghi danh',
    dotColor: '#ef4444',
    pillClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
};

const renderEnrollmentPill = (status: string) => {
  const meta = ENROLLMENT_STATUS_META[status] || {
    label: status,
    dotColor: '#64748b',
    pillClass: 'bg-slate-100 text-slate-600 border-slate-200/80',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium shrink-0 ${meta.pillClass}`}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: meta.dotColor }}
      />
      {meta.label}
    </span>
  );
};

const formatNumber = (val?: number | null): string => {
  if (val == null || Number.isNaN(val)) return '0';
  return Number(val.toFixed(2)).toString();
};

const calcScorePercent = (attempt?: QuizAttemptResponse): number | null => {
  if (!attempt || attempt.score == null || !attempt.maxScore || attempt.maxScore <= 0) {
    return null;
  }
  return Math.round((attempt.score / attempt.maxScore) * 10000) / 100;
};

const formatDateTime = (iso?: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const summarizeAttempts = (attempts: QuizAttemptResponse[]): QuizResultSummary | undefined => {
  if (!attempts || attempts.length === 0) return undefined;

  const sorted = [...attempts].sort((a, b) => b.attemptNumber - a.attemptNumber);
  const inProgressAttempt = sorted.find((a) => a.status === 'IN_PROGRESS');
  const finishedAttempts = sorted.filter(
    (a) => a.status === 'GRADED' || a.status === 'TIMEOUT' || a.status === 'SUBMITTED',
  );

  const passedAttempts = finishedAttempts.filter((a) => a.isPassed === true);
  const hasPassed = passedAttempts.length > 0;

  const pickBest = (list: QuizAttemptResponse[]): QuizAttemptResponse | undefined => {
    if (list.length === 0) return undefined;
    return list.reduce((best, cur) => {
      const bestPct = calcScorePercent(best) ?? -1;
      const curPct = calcScorePercent(cur) ?? -1;
      if (curPct > bestPct) return cur;
      if (curPct === bestPct && cur.attemptNumber > best.attemptNumber) return cur;
      return best;
    });
  };

  // Nếu đã từng đạt thì hiển thị lần đạt điểm cao nhất; ngược lại hiển thị lần có điểm cao nhất
  const displayAttempt = hasPassed ? pickBest(passedAttempts) : pickBest(finishedAttempts);

  return {
    totalAttempts: sorted.length,
    finishedCount: finishedAttempts.length,
    hasPassed,
    inProgressAttempt,
    displayAttempt,
    scorePercent: calcScorePercent(displayAttempt),
  };
};

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  });

  await Promise.all(runners);
  return results;
}

export default function AssignmentListPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [quizzes, setQuizzes] = useState<QuizWithCourse[]>([]);

  // Bộ lọc
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<number | 'ALL'>('ALL');
  const [resultFilter, setResultFilter] = useState<ResultFilter>('ALL');
  const [activeTab, setActiveTab] = useState<'MANDATORY' | 'OPTIONAL'>('MANDATORY');

  const [enrollments, setEnrollments] = useState<EnrollmentResponse[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    enrollmentApi
      .myEnrollments({ page: 0, size: 100 })
      .then(async (res) => {
        if (cancelled) return;
        const allEnrollments = res.content || [];
        setEnrollments(allEnrollments);

        const courseDetails = await Promise.all(
          allEnrollments.map((e) => courseApi.getById(e.courseId).catch(() => null)),
        );

        const allQuizzes: QuizWithCourse[] = [];
        courseDetails.forEach((course, index) => {
          if (!course) return;

          const enrollmentStatus = allEnrollments[index].status;
          const quizzesInCourse = (course.resources || []).filter(
            (r) => r.resourceType === 'QUIZ' && r.status === 'PUBLISHED',
          );

          quizzesInCourse.forEach((q) => {
            allQuizzes.push({
              ...q,
              courseId: q.courseId ?? course.id,
              courseTitle: course.title,
              courseCode: course.code || '',
              enrollmentStatus,
            });
          });
        });

        // Chỉ gọi API lấy lịch sử làm bài với enrollment ACTIVE / COMPLETED để tránh 403
        const quizzesWithResults = await runWithConcurrency(allQuizzes, 6, async (quiz) => {
          if (quiz.enrollmentStatus !== 'ACTIVE' && quiz.enrollmentStatus !== 'COMPLETED') {
            return quiz;
          }
          const attempts = await quizAttemptApi
            .getMyAttempts(quiz.courseId, quiz.id)
            .catch(() => [] as QuizAttemptResponse[]);

          return {
            ...quiz,
            result: summarizeAttempts(attempts),
          };
        });

        if (!cancelled) {
          setQuizzes(quizzesWithResults);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error('Không thể tải danh sách bài tập');
          console.error(err);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const courseOptions = useMemo(() => {
    const seen = new Set<number>();
    const options: { value: number | 'ALL'; label: string }[] = [
      { value: 'ALL', label: 'Tất cả khóa học' },
    ];
    enrollments.forEach((e) => {
      if (!seen.has(e.courseId)) {
        seen.add(e.courseId);
        options.push({
          value: e.courseId,
          label: e.courseTitle || `Khóa học #${e.courseId}`,
        });
      }
    });
    return options;
  }, [enrollments]);

  const filteredQuizzes = useMemo(() => {
    return quizzes.filter((q) => {
      const category = q.quizCategory || 'OPTIONAL';
      if (category !== activeTab) return false;

      if (selectedCourseId !== 'ALL' && q.courseId !== selectedCourseId) {
        return false;
      }

      if (resultFilter !== 'ALL') {
        const res = q.result;
        if (resultFilter === 'NOT_STARTED' && res) return false;
        if (resultFilter === 'IN_PROGRESS' && !res?.inProgressAttempt) return false;
        if (resultFilter === 'PASSED' && !res?.hasPassed) return false;
        if (
          resultFilter === 'FAILED' &&
          !(res && res.finishedCount > 0 && !res.hasPassed)
        ) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const kw = searchQuery.toLowerCase().trim();
        const matchTitle = q.title.toLowerCase().includes(kw);
        const matchCourse = q.courseTitle.toLowerCase().includes(kw);
        const matchCode = q.courseCode.toLowerCase().includes(kw);
        if (!matchTitle && !matchCourse && !matchCode) return false;
      }

      return true;
    });
  }, [quizzes, selectedCourseId, resultFilter, activeTab, searchQuery]);

  const mandatoryCount = useMemo(
    () => quizzes.filter((q) => (q.quizCategory || 'OPTIONAL') === 'MANDATORY').length,
    [quizzes],
  );
  const optionalCount = useMemo(
    () => quizzes.filter((q) => (q.quizCategory || 'OPTIONAL') === 'OPTIONAL').length,
    [quizzes],
  );
  const passedCount = useMemo(
    () => quizzes.filter((q) => q.result?.hasPassed).length,
    [quizzes],
  );
  const attemptedCount = useMemo(
    () => quizzes.filter((q) => (q.result?.finishedCount ?? 0) > 0).length,
    [quizzes],
  );

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    selectedCourseId !== 'ALL' ||
    resultFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCourseId('ALL');
    setResultFilter('ALL');
  };

  const handleStartQuiz = (quiz: QuizWithCourse, e?: MouseEvent) => {
    e?.stopPropagation();
    if (quiz.enrollmentStatus === 'TERMINATED') {
      toast.error('Khóa học này đã bị đình chỉ, bạn không thể làm bài tập.');
      return;
    }
    navigate(`/student/assignments/${quiz.courseId}/${quiz.id}`);
  };

  const handleViewHistory = (quiz: QuizWithCourse, e?: MouseEvent) => {
    e?.stopPropagation();
    if (quiz.enrollmentStatus === 'TERMINATED') {
      toast.error('Khóa học này đã bị đình chỉ.');
      return;
    }
    navigate(`/student/assignments/${quiz.courseId}/${quiz.id}/history`);
  };

  const handleCardClick = (quiz: QuizWithCourse, isReadOnlyDone: boolean) => {
    if (isReadOnlyDone) {
      handleViewHistory(quiz);
      return;
    }
    handleStartQuiz(quiz);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Bài tập & Kiểm tra"
        subtitle="Theo dõi và hoàn thành các bài trắc nghiệm từ các khóa học của bạn"
      />

      {/* ─── KPI SUMMARY STRIP ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] font-medium text-slate-500">
              Tổng bài kiểm tra
            </div>
            <div className="text-[20px] font-bold text-slate-900 tabular-nums mt-0.5">
              {loading ? '—' : quizzes.length}
            </div>
          </div>
          <span className="w-9 h-9 rounded-lg bg-slate-100 text-slate-600 inline-flex items-center justify-center text-[16px]">
            <FileDoneOutlined />
          </span>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] font-medium text-slate-500">
              Đã hoàn thành / Đạt
            </div>
            <div className="text-[20px] font-bold text-emerald-600 tabular-nums mt-0.5">
              {loading ? '—' : `${passedCount}/${quizzes.length}`}
            </div>
            {!loading && attemptedCount > 0 && (
              <div className="text-[11px] text-slate-400 mt-0.5">
                Đã làm {attemptedCount} bài
              </div>
            )}
          </div>
          <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 inline-flex items-center justify-center text-[16px]">
            <TrophyOutlined />
          </span>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] font-medium text-slate-500">
              Bài tập bắt buộc
            </div>
            <div className="text-[20px] font-bold text-purple-600 tabular-nums mt-0.5">
              {loading ? '—' : mandatoryCount}
            </div>
          </div>
          <span className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 border border-purple-100 inline-flex items-center justify-center text-[16px]">
            <CheckCircleOutlined />
          </span>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] font-medium text-slate-500">
              Khóa học tham gia
            </div>
            <div className="text-[20px] font-bold text-blue-600 tabular-nums mt-0.5">
              {loading ? '—' : enrollments.length}
            </div>
          </div>
          <span className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 inline-flex items-center justify-center text-[16px]">
            <BookOutlined />
          </span>
        </div>
      </div>

      {/* ─── UNIFIED TOOLBAR (TABS + FILTER) ─── */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 mb-5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <Segmented
          value={activeTab}
          onChange={(val) => setActiveTab(val as 'MANDATORY' | 'OPTIONAL')}
          options={[
            {
              value: 'MANDATORY',
              label: (
                <span className="inline-flex items-center gap-2 py-0.5 px-1 font-medium text-[13px]">
                  <span>Bắt buộc</span>
                  <span className="rounded-full bg-purple-100 text-purple-700 px-2 py-0 text-[11px] font-semibold tabular-nums">
                    {mandatoryCount}
                  </span>
                </span>
              ),
            },
            {
              value: 'OPTIONAL',
              label: (
                <span className="inline-flex items-center gap-2 py-0.5 px-1 font-medium text-[13px]">
                  <span>Tự chọn</span>
                  <span className="rounded-full bg-slate-200/80 text-slate-700 px-2 py-0 text-[11px] font-semibold tabular-nums">
                    {optionalCount}
                  </span>
                </span>
              ),
            },
          ]}
        />

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 xl:max-w-3xl justify-end">
          <Input
            placeholder="Tìm tên bài kiểm tra, mã hoặc tên khóa học..."
            prefix={<SearchOutlined className="text-slate-400" />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            allowClear
            className="!rounded-lg sm:w-60"
          />

          <Select
            className="sm:w-44"
            value={resultFilter}
            onChange={setResultFilter}
            options={[
              { value: 'ALL', label: 'Tất cả kết quả' },
              { value: 'PASSED', label: 'Đã đạt' },
              { value: 'FAILED', label: 'Chưa đạt' },
              { value: 'IN_PROGRESS', label: 'Đang làm dở' },
              { value: 'NOT_STARTED', label: 'Chưa làm' },
            ]}
          />

          <Select
            className="sm:w-56"
            value={selectedCourseId}
            onChange={setSelectedCourseId}
            suffixIcon={<FilterOutlined className="text-slate-400" />}
            options={courseOptions}
          />

          {hasActiveFilter && (
            <Button
              icon={<ReloadOutlined />}
              onClick={handleResetFilters}
              className="!rounded-lg text-slate-600"
            >
              Đặt lại
            </Button>
          )}
        </div>
      </div>

      {/* ─── NỘI DUNG DANH SÁCH ─── */}
      {loading ? (
        <Row gutter={[16, 16]}>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Col xs={24} md={12} xl={8} key={n}>
              <Card className="!rounded-xl border-slate-200/90 shadow-none">
                <Skeleton active paragraph={{ rows: 3 }} />
              </Card>
            </Col>
          ))}
        </Row>
      ) : filteredQuizzes.length > 0 ? (
        <Row gutter={[16, 16]}>
          {filteredQuizzes.map((quiz) => {
            const isLocked = quiz.enrollmentStatus === 'TERMINATED';
            const category = quiz.quizCategory || 'OPTIONAL';
            const result = quiz.result;
            const displayAttempt = result?.displayAttempt;
            const inProgressAttempt = result?.inProgressAttempt;
            const hasHistory = (result?.totalAttempts ?? 0) > 0;
            const passingScore = displayAttempt?.passingScore ?? quiz.passingScore ?? 70;
            const isMaxAttemptsReached =
              quiz.maxAttempts != null &&
              (result?.totalAttempts ?? 0) >= quiz.maxAttempts &&
              !inProgressAttempt;
            const isReadOnlyDone =
              (result?.hasPassed && category === 'MANDATORY') || isMaxAttemptsReached;

            return (
              <Col xs={24} md={12} xl={8} key={quiz.id}>
                <div
                  onClick={() => handleCardClick(quiz, isReadOnlyDone)}
                  className={`group h-full rounded-xl border bg-white p-5 flex flex-col transition-all duration-150 ${isLocked
                      ? 'border-slate-200/80 opacity-80 cursor-not-allowed'
                      : 'border-slate-200/90 hover:border-blue-300 hover:shadow-sm cursor-pointer'
                    }`}
                >
                  {/* Top Meta: Khóa học & Trạng thái ghi danh */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="inline-flex items-center gap-1.5 min-w-0 text-[12px] font-medium text-slate-600 bg-slate-100/90 border border-slate-200/70 rounded-md px-2 py-0.5">
                      <BookOutlined className="text-blue-600 shrink-0 text-[11px]" />
                      {quiz.courseCode && (
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          {quiz.courseCode}
                        </span>
                      )}
                      {quiz.courseCode && <span className="text-slate-300">•</span>}
                      <span className="truncate">{quiz.courseTitle}</span>
                    </div>

                    {renderEnrollmentPill(quiz.enrollmentStatus)}
                  </div>

                  {/* Title & Hashtag */}
                  <div className="mb-3.5">
                    <h3 className="text-[15.5px] font-bold text-slate-900 leading-snug group-hover:text-blue-600 transition-colors line-clamp-2 m-0">
                      {quiz.title}
                    </h3>
                    {quiz.hashtagFilter && (
                      <div className="mt-1.5">
                        <span className="inline-block font-mono text-[11px] text-slate-400 bg-slate-50 border border-slate-200/70 rounded px-1.5 py-0.5 truncate max-w-full">
                          #{quiz.hashtagFilter}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Khối kết quả đã làm (bấm trực tiếp để mở lịch sử chi tiết) */}
                  {displayAttempt ? (
                    <div
                      onClick={(e) => handleViewHistory(quiz, e)}
                      title="Xem chi tiết lịch sử các lần làm bài"
                      className={`rounded-lg border px-3 py-2.5 mb-3.5 transition-colors ${result.hasPassed
                          ? 'bg-emerald-50/70 border-emerald-200/80 hover:border-emerald-400'
                          : 'bg-rose-50/70 border-rose-200/80 hover:border-rose-400'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${result.hasPassed ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                        >
                          {result.hasPassed ? (
                            <CheckCircleOutlined />
                          ) : (
                            <CloseCircleOutlined />
                          )}
                          <span>{result.hasPassed ? 'Đã đạt' : 'Chưa đạt'}</span>
                          {displayAttempt.status === 'TIMEOUT' && (
                            <span className="text-[11px] font-normal opacity-80">
                              (Hết giờ)
                            </span>
                          )}
                        </span>

                        <span
                          className={`text-[13px] font-bold tabular-nums ${result.hasPassed ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                        >
                          {formatNumber(displayAttempt.score)}/
                          {formatNumber(displayAttempt.maxScore)}đ
                          {result.scorePercent != null && (
                            <span className="ml-1 text-[11.5px] font-semibold opacity-85">
                              ({formatNumber(result.scorePercent)}%)
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <HistoryOutlined className="text-[10.5px]" />
                          {quiz.maxAttempts
                            ? `Đã làm ${result.totalAttempts}/${quiz.maxAttempts} lượt`
                            : `Đã làm ${result.totalAttempts} lượt`}
                          {result.finishedCount > 1 && ' (điểm cao nhất)'}
                        </span>
                        {displayAttempt.submittedAt && (
                          <span className="tabular-nums shrink-0">
                            {formatDateTime(displayAttempt.submittedAt)}
                          </span>
                        )}
                      </div>

                      {inProgressAttempt && (
                        <div className="mt-1.5 pt-1.5 border-t border-amber-200/70 text-[11px] font-medium text-amber-700 inline-flex items-center gap-1">
                          <PlayCircleOutlined />
                          Đang có lượt #{inProgressAttempt.attemptNumber} chưa nộp
                        </div>
                      )}
                    </div>
                  ) : inProgressAttempt ? (
                    <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2.5 mb-3.5">
                      <div className="flex items-center justify-between gap-2 text-[12px] font-semibold text-amber-700">
                        <span className="inline-flex items-center gap-1.5">
                          <PlayCircleOutlined />
                          Đang làm dở (Lượt #{inProgressAttempt.attemptNumber})
                        </span>
                        {inProgressAttempt.startedAt && (
                          <span className="text-[11px] font-normal tabular-nums text-amber-700/80">
                            {formatDateTime(inProgressAttempt.startedAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : null}

                  {/* Metrics Grid */}
                  <div className="mt-auto grid grid-cols-3 gap-2 rounded-lg bg-slate-50/90 border border-slate-200/60 p-2.5 mb-4">
                    <div className="flex flex-col">
                      <span className="text-[10.5px] text-slate-400 font-medium">
                        Số câu hỏi
                      </span>
                      <span className="text-[13px] font-semibold text-slate-800 tabular-nums mt-0.5 inline-flex items-center gap-1">
                        <QuestionCircleOutlined className="text-blue-500 text-[11.5px]" />
                        {quiz.totalQuestions ?? 0} câu
                      </span>
                    </div>

                    <div className="flex flex-col border-l border-slate-200/80 pl-2.5">
                      <span className="text-[10.5px] text-slate-400 font-medium">
                        Thời gian
                      </span>
                      <span className="text-[13px] font-semibold text-slate-800 tabular-nums mt-0.5 inline-flex items-center gap-1">
                        <ClockCircleOutlined className="text-amber-500 text-[11.5px]" />
                        {quiz.timeLimit ? `${quiz.timeLimit} phút` : 'Tự do'}
                      </span>
                    </div>

                    <div className="flex flex-col border-l border-slate-200/80 pl-2.5">
                      <span className="text-[10.5px] text-slate-400 font-medium">
                        Điểm đạt
                      </span>
                      <span className="text-[13px] font-bold text-emerald-600 tabular-nums mt-0.5 inline-flex items-center gap-1">
                        <TrophyOutlined className="text-emerald-500 text-[11.5px]" />
                        {passingScore}%
                      </span>
                    </div>
                  </div>

                  {/* Footer Action */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <Tag
                      color={category === 'MANDATORY' ? 'purple' : 'default'}
                      className="!m-0 !rounded-full !text-[11px] !font-medium !px-2.5"
                    >
                      {category === 'MANDATORY' ? 'Bắt buộc' : 'Tự chọn'}
                    </Tag>

                    {isLocked ? (
                      <Button
                        size="small"
                        disabled
                        icon={<LockOutlined />}
                        className="!rounded-lg"
                      >
                        Đã khóa
                      </Button>
                    ) : isReadOnlyDone ? (
                      <Button
                        size="small"
                        icon={<EyeOutlined />}
                        onClick={(e) => handleViewHistory(quiz, e)}
                        className="!rounded-lg font-medium text-emerald-700 border-emerald-300 hover:!border-emerald-500 hover:!text-emerald-800"
                      >
                        Xem kết quả
                      </Button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {hasHistory && (
                          <Button
                            size="small"
                            icon={<HistoryOutlined />}
                            onClick={(e) => handleViewHistory(quiz, e)}
                            className="!rounded-lg font-medium text-slate-600"
                          >
                            Lịch sử
                          </Button>
                        )}

                        {inProgressAttempt ? (
                          <Button
                            size="small"
                            type="primary"
                            icon={<PlayCircleOutlined />}
                            onClick={(e) => handleStartQuiz(quiz, e)}
                            className="!rounded-lg !shadow-none !bg-amber-500 hover:!bg-amber-600 font-medium"
                          >
                            Tiếp tục
                          </Button>
                        ) : displayAttempt ? (
                          <Button
                            size="small"
                            type="primary"
                            ghost
                            icon={<ReloadOutlined />}
                            onClick={(e) => handleStartQuiz(quiz, e)}
                            className="!rounded-lg font-medium"
                          >
                            Làm lại
                          </Button>
                        ) : (
                          <Button
                            size="small"
                            type="primary"
                            icon={<ArrowRightOutlined />}
                            iconPosition="end"
                            onClick={(e) => handleStartQuiz(quiz, e)}
                            className="!rounded-lg !shadow-none font-medium"
                          >
                            Vào làm bài
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white py-14 px-4">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-[14.5px] font-semibold text-slate-700">
                  Không có bài tập{' '}
                  {activeTab === 'MANDATORY' ? 'bắt buộc' : 'tự chọn'} phù hợp
                </span>
                <span className="text-[13px] text-slate-400">
                  {hasActiveFilter
                    ? 'Thử xóa bộ lọc hiện tại hoặc tìm với từ khóa khác.'
                    : 'Chuyển sang tab còn lại để xem các bài kiểm tra khác.'}
                </span>
                {hasActiveFilter && (
                  <Button
                    size="small"
                    onClick={handleResetFilters}
                    className="mt-2 !rounded-lg"
                  >
                    Xóa bộ lọc
                  </Button>
                )}
              </div>
            }
          />
        </div>
      )}
    </PageContainer>
  );
}
