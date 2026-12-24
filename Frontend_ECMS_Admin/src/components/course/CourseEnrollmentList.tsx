// src/components/course/CourseEnrollmentList.tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, DatePicker, Descriptions, Divider, Dropdown, Form, Input, Modal,
  Popconfirm, Progress, Select, Space, Table, Tag, Tooltip, Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckCircleOutlined,
  EditOutlined,
  EyeOutlined,
  HistoryOutlined,
  SendOutlined,
  SafetyCertificateOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { enrollmentApi } from '@/services/api/enrollment';
import { courseApi } from '@/services/api/course/courseApi';
import { issuedDocumentApi } from '../../services/api/certificate/issuedDocumentApi';
import type { CourseDetailResponse, CourseResponse, ProgressType } from '@/services/types/course';
import type {
  IssuedDocumentResponse,
  IssuedDocumentStatus,
  IssueDocumentRequest,
  UpdateDraftDocumentRequest,
} from '@/services/types/cetificate/issuedDocument';
import EnrollmentStatusTag from '@/components/enrollment/EnrollmentStatusTag';
import {
  ENROLLMENT_STATUS_FILTER_OPTIONS,
  ENROLLMENT_STATUS_LABEL,
  TERMINATE_REASON_PRESETS,
} from '@/constants/enrollment';
import type { EnrollmentStatusFilter } from '@/constants/enrollment';
import { showError } from '@/utils/errorHelper';
import { requestApi } from '@/services/api/request/requestApi';
import { useAuth } from '@/hooks/useAuth';
import type { CourseStatus, CourseType } from '@/services/types/course/enums';
import type { AttendanceMatrixResponse, EnrollmentResponse, EnrollmentStatusLogResponse, GradeReviewStatusResponse } from '@/services/types/enrollment';
import GradeReviewActions from '@/components/course/enrollment/GradeReviewActions';
import ReopenCompletionModal from '@/components/course/enrollment/ReopenCompletionModal';
import IssuedDocumentFormDrawer from '@/components/course/certificate/IssuedDocumentFormDrawer';
import { CertificateScoreImportModal } from '../course/certificate/CertificateScoreImportModal';

const { Text } = Typography;
const enrollmentStatuses: EnrollmentStatusFilter[] = [
  'PENDING',
  'ACTIVE',
  'RESERVED',
  'TERMINATED',
  'COMPLETED',
  'COMPLETED_PASSED',
  'COMPLETED_FAILED',
];

/** Tie-breaker khi hai văn bằng cùng thời điểm tạo; bản mới nhất vẫn được ưu tiên. */
const STATUS_PRIORITY: Record<IssuedDocumentStatus, number> = {
  DRAFT: 0,
  PENDING_APPROVAL: 1,
  ISSUED: 2,
  REVOKED: 3,
};

export type EnrollmentCourseInfo = Omit<CourseDetailResponse, 'progressType'> & {
  progressType?: ProgressType;
};

interface CourseEnrollmentListProps {
  courseId: number;
  courseType: CourseType;
  courseStatus: CourseStatus;
  maxCertificateScore?: number;
  certificateTypeId?: number | null;
  certificateTypeCode?: string | null;
  course?: EnrollmentCourseInfo;
}
const priorityOf = (status: IssuedDocumentStatus | undefined | null) =>
  status ? STATUS_PRIORITY[status] ?? 99 : 99;

/** Chọn văn bằng mới nhất; nếu bản mới nhất đã thu hồi thì cho phép tạo bản thay thế. */
const pickDocForEnrollment = (
  docs: IssuedDocumentResponse[],
  enrollmentId: number,
  documentKind: IssuedDocumentResponse['documentKind'],
): IssuedDocumentResponse | null => {
  let latest: IssuedDocumentResponse | null = null;
  for (const doc of docs) {
    if (Number(doc.enrollmentId) !== enrollmentId) continue;
    if (doc.documentKind !== documentKind) continue;
    const candidateTime = Date.parse(doc.createdAt ?? '');
    const latestTime = latest ? Date.parse(latest.createdAt ?? '') : Number.NEGATIVE_INFINITY;
    if (!latest || candidateTime > latestTime
        || (candidateTime === latestTime && priorityOf(doc.status) < priorityOf(latest.status))) {
      latest = doc;
    }
  }
  return latest?.status === 'REVOKED' ? null : latest;
};

const CERTIFICATE_TOTAL_KEYS = ['certificateScore', 'TOTAL', 'total', 'overall', 'OVERALL'];

const certificateScoreOf = (doc?: IssuedDocumentResponse | null): number | null => {
  const scores = doc?.scores;
  if (!scores) return null;
  for (const key of CERTIFICATE_TOTAL_KEYS) {
    const val = scores[key];
    if (typeof val === 'number' && !Number.isNaN(val)) return val;
    if (typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val))) {
      return Number(val);
    }
  }
  return null;
};

/** Tab học viên trong khóa học; thao tác vòng đời được thực hiện trong ngữ cảnh khóa này. */
export default function CourseEnrollmentList({
  courseId,
  courseType,
  courseStatus,
  maxCertificateScore: _maxCertificateScore = 100,
  certificateTypeId,
  certificateTypeCode,
  course,
}: CourseEnrollmentListProps) {
  const isOnline = courseType === 'ONLINE';
  const hasCertificateType = certificateTypeId != null || Boolean(certificateTypeCode);
  const { isAdmin, isInstructor, hasRole } = useAuth();
  // ADMIN: full quyền. INSTRUCTOR: chỉ xem + thao tác trên khóa OFFLINE mình dạy.
  // Khóa ONLINE với INSTRUCTOR là read-only hoàn toàn.
  const canEditEnrollment = isAdmin() || hasRole('ACADEMIC_ADMIN');
  const courseOngoing = courseStatus === 'ONGOING';
  const scoreEntryCourseEligible = courseStatus === 'ONGOING' || courseStatus === 'FINISHED';
  const isReadOnlyCourse = courseStatus === 'CANCELLED' || courseStatus === 'ARCHIVED';
  const isHoldOverdue = (row?: EnrollmentResponse | null) =>
    Boolean(row && row.status === 'RESERVED' && row.holdEndDate && dayjs(row.holdEndDate).isBefore(dayjs(), 'day'));
  const canManageScores = isInstructor() && !isOnline && scoreEntryCourseEligible;
  const canComplete = isInstructor() && !isOnline;
  const showActions = canEditEnrollment || (isInstructor() && !isOnline);
  const [searchParams, setSearchParams] = useSearchParams();
  const highlightParam = searchParams.get('highlight');
  const highlightId = highlightParam ? Number(highlightParam) : undefined;
  const refreshToken = searchParams.get('_t');

  const requestedStatus = searchParams.get('status') as EnrollmentStatusFilter | null;

  const [rows, setRows] = useState<EnrollmentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [exportingRoster, setExportingRoster] = useState(false);
  const [activeStatus, setActiveStatus] = useState<EnrollmentStatusFilter | undefined>(
    requestedStatus && enrollmentStatuses.includes(requestedStatus) ? requestedStatus : undefined,
  );
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [pageNumber, setPageNumber] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);

  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedEnrollment, setSelectedEnrollment] = useState<EnrollmentResponse | null>(null);
  const [history, setHistory] = useState<EnrollmentStatusLogResponse[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [transferCourses, setTransferCourses] = useState<CourseResponse[]>([]);
  const [loadingTransferCourses, setLoadingTransferCourses] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopening, setReopening] = useState(false);
  // Grade review approval state
  const [gradeReviewStatus, setGradeReviewStatus] = useState<GradeReviewStatusResponse | null>(null);
  const certificateScoreLocked = hasCertificateType && !isOnline && (
    gradeReviewStatus?.status === 'PENDING_APPROVAL' || gradeReviewStatus?.status === 'APPROVED'
  );
  const canSubmitGradeReview = hasCertificateType
    && canManageScores
    && (courseStatus === 'ONGOING' || courseStatus === 'FINISHED')
    && !['APPROVED', 'PENDING_APPROVAL'].includes(gradeReviewStatus?.status ?? '');
  const [submittingGradeReview, setSubmittingGradeReview] = useState(false);
  const [recallingGradeReview, setRecallingGradeReview] = useState(false);
  const [completingEnrollmentId, setCompletingEnrollmentId] = useState<number | null>(null);
  const [completionReviewOpen, setCompletionReviewOpen] = useState(false);
  const [completionReviewLoading, setCompletionReviewLoading] = useState(false);
  const [completionReviewSaving, setCompletionReviewSaving] = useState(false);
  const [completionReviewRows, setCompletionReviewRows] = useState<EnrollmentResponse[]>([]);
  const [completionChoices, setCompletionChoices] = useState<Record<number, 'PASSED' | 'FAILED' | undefined>>({});
  const [completionAttendance, setCompletionAttendance] = useState<AttendanceMatrixResponse | null>(null);

  // State cho Drawer nhập điểm chi tiết & bản nháp chứng chỉ/bảng điểm
  const [courseDocuments, setCourseDocuments] = useState<IssuedDocumentResponse[]>([]);
  const [certDrawerOpen, setCertDrawerOpen] = useState(false);
  const [certDrawerSaving, setCertDrawerSaving] = useState(false);
  const [editingCertDoc, setEditingCertDoc] = useState<IssuedDocumentResponse | null>(null);
  const [targetCertEnrollment, setTargetCertEnrollment] = useState<EnrollmentResponse | null>(null);
  const [certScoreImportOpen, setCertScoreImportOpen] = useState(false);
  const [scoreSheetOpen, setScoreSheetOpen] = useState(false);
  const [gradeReviewNotificationOpen, setGradeReviewNotificationOpen] = useState(false);

  const [form] = Form.useForm();
  const editAction = Form.useWatch('editAction', form);
  const terminationReasonCategory = Form.useWatch('terminationReasonCategory', form);

  const loadTransferCourses = async () => {
    setLoadingTransferCourses(true);
    try {
      const result = await courseApi.search({ type: 'OFFLINE', page: 0, size: 100 });
      setTransferCourses(
        ((result.content ?? []) as CourseResponse[]).filter((c) =>
          c.id !== courseId && c.status === 'PUBLISHED',
        ),
      );
    } catch (err) {
      showError(err, 'Không tải được danh sách khóa học nhận chuyển');
    } finally {
      setLoadingTransferCourses(false);
    }
  };

  const loadCourseDocuments = useCallback(async () => {
    try {
      const docs = await issuedDocumentApi.getByCourse(courseId);
      setCourseDocuments(docs ?? []);
    } catch {
      // Bỏ qua nếu khóa học chưa cấu hình chứng chỉ
    }
  }, [courseId]);

  const loadGradeReviewStatus = useCallback(async () => {
    if (isOnline || !hasCertificateType) {
      setGradeReviewStatus(null);
      return;
    }
    try {
      const status = await enrollmentApi.getGradeReviewStatus(courseId);
      setGradeReviewStatus(status);
    } catch {
      // fallback
    }
  }, [courseId, hasCertificateType, isOnline]);

  const handleSubmitGradeReview = async () => {
    setSubmittingGradeReview(true);
    try {
      const res = await enrollmentApi.submitGradeReview(courseId);
      setGradeReviewStatus(res);
      setGradeReviewNotificationOpen(false);
      toast.success('Đã gửi yêu cầu phê duyệt bảng điểm tới Admin');
    } catch (err) {
      showError(err, 'Không thể gửi duyệt bảng điểm');
    } finally {
      setSubmittingGradeReview(false);
    }
  };

  const handleRecallGradeReview = async () => {
    if (!gradeReviewStatus?.requestId) return;
    setRecallingGradeReview(true);
    try {
      await requestApi.cancel(gradeReviewStatus.requestId);
      setGradeReviewNotificationOpen(false);
      toast.success('Đã thu hồi bảng điểm; có thể chỉnh sửa và gửi duyệt lại');
      await loadGradeReviewStatus();
      await loadEnrollments();
    } catch (err) {
      showError(err, 'Không thể thu hồi bảng điểm');
    } finally {
      setRecallingGradeReview(false);
    }
  };

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    try {
      const page = await enrollmentApi.search({
        courseId,
        page: pageNumber,
        size: pageSize,
        status: activeStatus === 'COMPLETED_PASSED' || activeStatus === 'COMPLETED_FAILED' ? 'COMPLETED' : activeStatus,
        completionResult: activeStatus === 'COMPLETED_PASSED'
          ? 'PASSED'
          : activeStatus === 'COMPLETED_FAILED'
            ? 'FAILED'
            : undefined,
        search: search || undefined,
        includeCompletionEligibility: !isOnline,
      });
      setRows(page.content ?? []);
      setTotal(page.totalElements ?? 0);
    } catch (err) {
      showError(err, 'Không tải được danh sách học viên ghi danh');
    } finally {
      setLoading(false);
    }
  }, [activeStatus, courseId, isOnline, pageNumber, pageSize, search]);

  useEffect(() => {
    void loadEnrollments();
    void loadGradeReviewStatus();
    void loadCourseDocuments();
  }, [loadEnrollments, loadGradeReviewStatus, loadCourseDocuments]);

  useEffect(() => {
    if (!refreshToken) return;
    void loadEnrollments();
    void loadGradeReviewStatus();
    void loadCourseDocuments();
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('_t');
    setSearchParams(nextParams, { replace: true });
  }, [
    loadCourseDocuments, loadEnrollments, loadGradeReviewStatus,
    refreshToken, searchParams, setSearchParams,
  ]);

  useEffect(() => {
    if (searchParams.get('showGradeSheet') !== '1') return;
    setScoreSheetOpen(true);
    setGradeReviewNotificationOpen(true);
    void loadEnrollments();
    void loadGradeReviewStatus();
    void loadCourseDocuments();
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('showGradeSheet');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams, loadEnrollments, loadGradeReviewStatus, loadCourseDocuments]);

  useEffect(() => {
    if (!highlightId || rows.length === 0) return;
    const timer = setTimeout(() => {
      const el = document.querySelector(`[data-row-key="${highlightId}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [highlightId, rows]);

  useEffect(() => {
    if (requestedStatus && enrollmentStatuses.includes(requestedStatus)) {
      setActiveStatus(requestedStatus);
      setPageNumber(0);
    } else if (!requestedStatus) {
      setActiveStatus(undefined);
      setPageNumber(0);
    }
  }, [requestedStatus]);

  // Map enrollmentId -> văn bằng mới nhất; bản mới nhất đã thu hồi thì không xem là bản hiện hành.
  const docByEnrollmentId = useMemo(() => {
    const map = new Map<number, IssuedDocumentResponse>();
    const latestByEnrollment = new Map<number, IssuedDocumentResponse>();
    const expectedDocumentKind = certificateTypeId || certificateTypeCode ? 'CERTIFICATE' : 'TRANSCRIPT';
    courseDocuments.forEach((doc) => {
      const enrId = Number(doc.enrollmentId);
      if (Number.isNaN(enrId) || doc.documentKind !== expectedDocumentKind) return;
      const prev = latestByEnrollment.get(enrId);
      const docTime = Date.parse(doc.createdAt ?? '');
      const prevTime = prev ? Date.parse(prev.createdAt ?? '') : Number.NEGATIVE_INFINITY;
      if (!prev || docTime > prevTime
          || (docTime === prevTime && priorityOf(doc.status) < priorityOf(prev.status))) {
        latestByEnrollment.set(enrId, doc);
      }
    });
    latestByEnrollment.forEach((doc, enrollmentId) => {
      if (doc.status !== 'REVOKED') map.set(enrollmentId, doc);
    });
    return map;
  }, [courseDocuments, certificateTypeId, certificateTypeCode]);

  const completionScoreKeys = useMemo(() => {
    const keySet = new Set<string>();
    completionReviewRows.forEach((row) => {
      Object.keys(docByEnrollmentId.get(row.enrollmentId)?.scores ?? {}).forEach((key) => {
        if (key !== 'certificateScore') keySet.add(key);
      });
    });
    const preferred = ['listening', 'reading', 'writing', 'speaking', 'overall', 'total', 'TOTAL', 'score'];
    return [
      ...preferred.filter((key) => keySet.has(key)),
      ...Array.from(keySet).filter((key) => !preferred.includes(key)).sort(),
    ];
  }, [completionReviewRows, docByEnrollmentId]);

  // Mở Drawer: luôn chọn đúng document hiện hành; nếu cache chưa có thì fetch lại.
  const openCertScoreDrawer = async (row: EnrollmentResponse) => {
    setTargetCertEnrollment(row);
    setEditingCertDoc(null); // reset để tránh dính doc của row trước

    let existing = docByEnrollmentId.get(Number(row.enrollmentId)) ?? null;

    if (!existing) {
      try {
        const latestDocs = await issuedDocumentApi.getByCourse(courseId);
        setCourseDocuments(latestDocs ?? []);
        existing = pickDocForEnrollment(
          latestDocs ?? [],
          Number(row.enrollmentId),
          certificateTypeId || certificateTypeCode ? 'CERTIFICATE' : 'TRANSCRIPT',
        );
      } catch (err) {
        showError(err, 'Không tải được bản nháp chứng chỉ của học viên');
        return; // không mở drawer với editingDoc = null
      }
    }

    setEditingCertDoc(existing);
    setCertDrawerOpen(true);
  };

  const handleCreateCertDraft = async (payload: IssueDocumentRequest) => {
    setCertDrawerSaving(true);
    try {
      await issuedDocumentApi.createDraft(payload);
      toast.success('Đã tạo bản nháp bảng điểm');
      setCertDrawerOpen(false);
      await loadCourseDocuments();
    } catch (err) {
      showError(err, 'Không thể tạo bản nháp');
    } finally {
      setCertDrawerSaving(false);
    }
  };

  const handleUpdateCertDraft = async (id: number, payload: UpdateDraftDocumentRequest) => {
    setCertDrawerSaving(true);
    try {
      await issuedDocumentApi.updateDraft(id, payload);
      toast.success('Đã cập nhật bản nháp');
      setCertDrawerOpen(false);
      await loadCourseDocuments();
    } catch (err) {
      showError(err, 'Không thể cập nhật bản nháp');
    } finally {
      setCertDrawerSaving(false);
    }
  };

  const openDetails = (enrollment: EnrollmentResponse) => {
    setSelectedEnrollment(enrollment);
    setHistory([]);
    setDetailOpen(true);
  };

  const submitSearch = (value: string) => {
    setSearch(value.trim());
    setPageNumber(0);
  };

  const openHistory = async () => {
    if (!selectedEnrollment) return;
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      setHistory(await enrollmentApi.statusHistory(selectedEnrollment.enrollmentId));
    } catch (err) {
      showError(err, 'Không tải được lịch sử trạng thái');
    } finally {
      setHistoryLoading(false);
    }
  };

  const openEdit = (enrollment: EnrollmentResponse) => {
    setSelectedEnrollment(enrollment);
    setEditOpen(true);
    form.resetFields();
    form.setFieldsValue({
      editAction: enrollment.status === 'PENDING'
        ? 'reserve'
        : enrollment.status === 'RESERVED'
          ? 'terminate'
          : enrollment.status === 'TERMINATED' && courseOngoing
            ? 'restore-active'
          : enrollment.status === 'ACTIVE' && !isOnline && courseOngoing
            ? 'reserve'
            : undefined,
      startDate: dayjs(),
      endDate: dayjs().add(1, 'month'),
    });
  };

  const saveEdit = async (values: Record<string, unknown>) => {
    if (!selectedEnrollment) return;
    const selectedAction = values.editAction as string;
    setSaving(true);
    try {
      if (selectedAction === 'reserve') {
        await enrollmentApi.reserve(selectedEnrollment.enrollmentId, {
          reason: String(values.reason ?? '').trim(),
          startDate: dayjs(values.startDate as dayjs.ConfigType).format('YYYY-MM-DD'),
          endDate: dayjs(values.endDate as dayjs.ConfigType).format('YYYY-MM-DD'),
        });
      } else if (selectedAction === 'restore-active' || selectedAction === 'restore-reserved') {
        await enrollmentApi.restoreStatus(selectedEnrollment.enrollmentId, {
          targetStatus: selectedAction === 'restore-active' ? 'ACTIVE' : 'RESERVED',
          reason: String(values.reason ?? '').trim(),
          ...(selectedAction === 'restore-reserved'
            ? {
                startDate: dayjs(values.startDate as dayjs.ConfigType).format('YYYY-MM-DD'),
                endDate: dayjs(values.endDate as dayjs.ConfigType).format('YYYY-MM-DD'),
              }
            : {}),
        });
      } else {
        const canTransfer = selectedEnrollment.status === 'RESERVED' || selectedEnrollment.status === 'PENDING';
        const reason = canTransfer
          ? values.terminationReasonCategory === 'Lý do khác'
            ? `Lý do khác: ${String(values.terminationReasonDetail ?? '').trim()}`
            : String(values.terminationReasonCategory ?? '').trim()
          : String(values.reason ?? '').trim();
        await enrollmentApi.terminate(selectedEnrollment.enrollmentId, {
          reason,
          ...(canTransfer && values.terminationReasonCategory === 'Chuyển khóa'
            ? { targetCourseId: Number(values.targetCourseId) }
            : {}),
        });
      }
      toast.success('Đã cập nhật ghi danh');
      setEditOpen(false);
      setSelectedEnrollment(null);
      form.resetFields();
      await loadEnrollments();
    } catch (err) {
      showError(err, 'Không thể cập nhật học viên');
    } finally {
      setSaving(false);
    }
  };

  const openReopenCompletion = (enrollment: EnrollmentResponse) => {
    setSelectedEnrollment(enrollment);
    setReopenOpen(true);
  };

  const saveReopenCompletion = async (reason: string): Promise<boolean> => {
    if (!selectedEnrollment) return false;
    setReopening(true);
    try {
      const reopenedEnrollment = await enrollmentApi.reopenCompletion(selectedEnrollment.enrollmentId, { reason });
      // The review table has its own data source, separate from the main enrollment list.
      // Patch both immediately so the row reflects the undo without waiting for a reload.
      setRows((current) => current.map((row) =>
        row.enrollmentId === reopenedEnrollment.enrollmentId ? reopenedEnrollment : row,
      ));
      setCompletionReviewRows((current) => current.map((row) =>
        row.enrollmentId === reopenedEnrollment.enrollmentId ? reopenedEnrollment : row,
      ));
      toast.success('Đã hoàn tác xét hoàn thành; học viên trở về Đang học');
      setReopenOpen(false);
      setSelectedEnrollment(null);
      await loadEnrollments();
      return true;
    } catch (err) {
      showError(err, 'Không thể hoàn tác xét hoàn thành');
      return false;
    } finally {
      setReopening(false);
    }
  };

  const exportRoster = async () => {
    setExportingRoster(true);
    try {
      const blob = await enrollmentApi.exportCourseRoster(courseId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `course-${courseId}-roster.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Đã tải danh sách Excel');
    } catch (err) {
      showError(err, 'Không thể xuất danh sách Excel');
    } finally {
      setExportingRoster(false);
    }
  };

  const canCompleteEnrollment = (row: EnrollmentResponse) => {
    const eligibleExceptAbsence = row.completionBlockedReason?.startsWith('Vượt ngưỡng vắng tối đa') ?? false;
    const certificateScore = certificateScoreOf(docByEnrollmentId.get(row.enrollmentId));
    return courseStatus === 'FINISHED'
      && (!hasCertificateType || gradeReviewStatus?.status === 'APPROVED')
      && row.status === 'ACTIVE'
      && certificateScore != null
      && (row.completionEligible === true || eligibleExceptAbsence);
  };

  const canMarkEnrollmentPassed = (row: EnrollmentResponse) => {
    const certificateScore = certificateScoreOf(docByEnrollmentId.get(row.enrollmentId));
    return row.completionEligible === true && certificateScore != null;
  };

  const completeEnrollment = async (row: EnrollmentResponse, result: 'PASSED' | 'FAILED') => {
    setCompletingEnrollmentId(row.enrollmentId);
    try {
      await enrollmentApi.complete(row.enrollmentId, result);
      toast.success(result === 'PASSED' ? 'Đã xét hoàn thành (Đạt)' : 'Đã xét hoàn thành (Không đạt)');
      await loadEnrollments();
    } catch (err) {
      showError(err, 'Không thể xét hoàn thành học viên');
    } finally {
      setCompletingEnrollmentId(null);
    }
  };

  const openCompletionReview = async () => {
    setCompletionReviewOpen(true);
    setCompletionReviewLoading(true);
    try {
      const [activePage, completedPage, attendance] = await Promise.all([
        enrollmentApi.search({ courseId, status: 'ACTIVE', page: 0, size: 1000, includeCompletionEligibility: true }),
        enrollmentApi.search({ courseId, status: 'COMPLETED', page: 0, size: 1000 }),
        enrollmentApi.courseAttendanceMatrix(courseId),
      ]);
      setCompletionReviewRows([...(activePage.content ?? []), ...(completedPage.content ?? [])]);
      setCompletionAttendance(attendance);
      setCompletionChoices({});
    } catch (err) {
      showError(err, 'Không tải được danh sách xét hoàn thành');
    } finally {
      setCompletionReviewLoading(false);
    }
  };

  const saveCompletionReview = async () => {
    const chosen = completionReviewRows.filter((row) => completionChoices[row.enrollmentId]);
    if (chosen.length === 0) {
      toast.error('Hãy chọn Đạt hoặc Không đạt cho ít nhất một học viên');
      return;
    }
    setCompletionReviewSaving(true);
    try {
      // Gửi đồng thời thay vì tuần tự: mỗi lần complete() là 1 round-trip + validate/lưu/event trên BE.
      const results = await Promise.allSettled(
        chosen.map((row) => enrollmentApi.complete(row.enrollmentId, completionChoices[row.enrollmentId]!))
      );
      const succeededIds = new Set<number>();
      const failures: string[] = [];
      results.forEach((result, index) => {
        const row = chosen[index];
        if (result.status === 'fulfilled') {
          succeededIds.add(row.enrollmentId);
        } else {
          const reason = result.reason;
          failures.push(`${row.studentName || `#${row.enrollmentId}`}: ${reason instanceof Error ? reason.message : 'không thể lưu'}`);
        }
      });
      const success = succeededIds.size;
      if (success) toast.success(`Đã xét kết quả cho ${success} học viên`);
      if (failures.length) toast.error(`Một số học viên chưa được cập nhật: ${failures[0]}`);
      if (success) {
        await loadEnrollments();
        // Giữ lại học viên bị lỗi để giảng viên có thể thử lại.
        const remaining = completionReviewRows.filter((row) => !succeededIds.has(row.enrollmentId));
        setCompletionReviewRows(remaining);
        setCompletionChoices({});
      }
      if (success && failures.length === 0) setCompletionReviewOpen(false);
    } finally {
      setCompletionReviewSaving(false);
    }
  };

  const confirmIndividualCompletion = (row: EnrollmentResponse, result: 'PASSED' | 'FAILED') => {
    const resultLabel = result === 'PASSED' ? 'Đạt' : 'Không đạt';
    Modal.confirm({
      title: `Xét hoàn thành: ${resultLabel}`,
      content: `Xác nhận xét học viên ${row.studentName || `#${row.enrollmentId}`} là ${resultLabel}?`,
      okText: 'Xác nhận',
      cancelText: 'Hủy',
      onOk: () => completeEnrollment(row, result),
    });
  };

  const columns: ColumnsType<EnrollmentResponse> = [
    {
      title: 'STT',
      key: 'stt',
      width: 56,
      align: 'center',
      render: (_: unknown, __: EnrollmentResponse, index: number) => pageNumber * pageSize + index + 1,
    },
    { title: 'Mã ghi danh', dataIndex: 'enrollmentId', width: 110, render: (id) => <Text strong>#{id}</Text> },
    {
      title: isOnline ? 'Người mua' : 'Học viên',
      render: (_, row) => {
        const canOpenDrawer = canManageScores || canEditEnrollment;
        return (
          <div className="min-w-0">
            <div
              style={{ fontWeight: 600, color: '#1e293b' }}
              className={canOpenDrawer ? 'cursor-pointer hover:text-blue-600 transition-colors truncate' : 'truncate'}
              onClick={() => {
                if (canOpenDrawer) void openCertScoreDrawer(row);
              }}
              title={row.studentName || undefined}
            >
              {row.studentName || (row.studentId ? `Học viên #${row.studentId}` : `Tài khoản #${row.accountId}`)}
            </div>
            {row.studentCode && <Text type="secondary" style={{ fontSize: 12 }}>Mã: {row.studentCode}</Text>}
          </div>
        );
      },
    },
    {
      title: 'Hình thức',
      dataIndex: 'enrollmentType',
      width: 96,
      render: (t) => <Tag color={t === 'ONLINE' ? 'blue' : 'green'}>{t === 'ONLINE' ? 'Online' : 'Offline'}</Tag>,
    },
    {
      title: isOnline ? 'Ngày mua' : 'Ngày ghi danh',
      dataIndex: 'enrolledAt',
      width: 150,
      render: (value: string) => (value ? dayjs(value).format('DD/MM/YYYY HH:mm') : '?'),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      width: 170,
      render: (status, row) => (
        <Space orientation="vertical" size={2}>
          {status === 'COMPLETED' && row.completionResult
            ? <Tag color="purple">Hoàn thành ({row.completionResult === 'PASSED' ? 'Đạt' : 'Không đạt'})</Tag>
            : <EnrollmentStatusTag status={status} />}
          {isHoldOverdue(row) && (
            <Tooltip title={`Hạn bảo lưu đến ${dayjs(row.holdEndDate).format('DD/MM/YYYY')}`}>
              <Tag color="red" bordered={false} className="!mr-0 text-[11px]">
                Quá hạn
              </Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];
  // Điểm chi tiết xem ở "Xem bảng điểm" để bảng gọn.

  if (showActions) {
    columns.push({
      title: 'Thao tác',
      fixed: 'right',
      width: 200,
      render: (_, row) => (
        <Space>
          <Tooltip title="Xem chi tiết">
            <Button size="small" aria-label="Xem chi tiết" icon={<EyeOutlined />} onClick={() => openDetails(row)} />
          </Tooltip>
          {!isReadOnlyCourse && (canManageScores || canEditEnrollment) && (() => {
            const existingDoc = docByEnrollmentId.get(row.enrollmentId);
            return (
              <Tooltip title="Xem/nhập bảng điểm">
                <Button
                  size="small"
                  type={existingDoc ? 'primary' : 'default'}
                  ghost={Boolean(existingDoc)}
                  aria-label="Nhập điểm chi tiết chứng chỉ"
                  icon={<SafetyCertificateOutlined />}
                  onClick={() => void openCertScoreDrawer(row)}
                />
              </Tooltip>
            );
          })()}
          {canComplete && !isOnline && courseStatus === 'FINISHED' && row.status === 'ACTIVE' && (
            <Tooltip
              title={
                canCompleteEnrollment(row)
                  ? 'Xét hoàn thành riêng học viên này'
                  : row.completionBlockedReason || 'Cần bảng điểm được duyệt và đủ điều kiện xét hoàn thành.'
              }
            >
              <Dropdown
                trigger={['click']}
                menu={{
                  items: [
                    {
                      key: 'PASSED',
                      label: 'Hoàn thành (Đạt)',
                      disabled: !canMarkEnrollmentPassed(row),
                    },
                    { key: 'FAILED', label: 'Hoàn thành (Không đạt)' },
                  ],
                  onClick: ({ key }) => confirmIndividualCompletion(
                    row,
                    key === 'PASSED' ? 'PASSED' : 'FAILED',
                  ),
                }}
              >
                <Button
                  size="small"
                  aria-label="Xét hoàn thành học viên"
                  icon={<CheckCircleOutlined />}
                  disabled={!canCompleteEnrollment(row)}
                  loading={completingEnrollmentId === row.enrollmentId}
                />
              </Dropdown>
            </Tooltip>
          )}
          {canEditEnrollment && !isOnline && row.status !== 'COMPLETED'
            && (row.status === 'PENDING'
              || (row.status === 'ACTIVE' && courseOngoing)
              || (row.status === 'RESERVED' && ['ONGOING', 'FINISHED'].includes(courseStatus ?? ''))
              || (row.status === 'TERMINATED' && courseOngoing)) && (
            <Tooltip title="Chỉnh sửa">
              <Button size="small" aria-label="Chỉnh sửa" icon={<EditOutlined />} onClick={() => openEdit(row)} />
            </Tooltip>
          )}
        </Space>
      ),
    });
  }

  return (
    <Space orientation="vertical" size="middle" className="w-full">

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Input.Search
          allowClear
          placeholder="Tìm học viên, mã học viên hoặc hóa đơn"
          style={{ width: 260 }}
          value={searchInput}
          onChange={(event) => {
            setSearchInput(event.target.value);
            if (!event.target.value) submitSearch('');
          }}
          onSearch={submitSearch}
        />
        {!isOnline && (
          <Select
            style={{ width: 180 }}
            value={activeStatus ?? ''}
            onChange={(key) => {
              const nextStatus = key ? key as EnrollmentStatusFilter : undefined;
              setActiveStatus(nextStatus);
              setPageNumber(0);
              const nextParams = new URLSearchParams(searchParams);
              if (nextStatus) nextParams.set('status', nextStatus);
              else nextParams.delete('status');
              nextParams.delete('studentId');
              nextParams.delete('accountId');
              setSearchParams(nextParams, { replace: true });
            }}
            options={[
              { value: '', label: 'Tất cả trạng thái' },
              ...ENROLLMENT_STATUS_FILTER_OPTIONS.filter((option) => option.value !== 'COMPLETED'),
            ]}
          />
        )}
        {!isOnline && (
          <Button onClick={() => setScoreSheetOpen(true)}>Xem bảng điểm</Button>
        )}
        {canManageScores && courseStatus === 'FINISHED' && (
          <Button type="primary" onClick={() => void openCompletionReview()}>
            Xét kết quả hoàn thành
          </Button>
        )}
        {!isReadOnlyCourse && scoreEntryCourseEligible && (canManageScores || canEditEnrollment) && !isOnline && (
          <Tooltip title={certificateScoreLocked ? 'Điểm chứng chỉ đã gửi duyệt hoặc đã duyệt; chỉ nhập lại sau khi ADMIN mở lại bảng điểm.' : undefined}>
            <Button
              disabled={certificateScoreLocked}
              onClick={() => setCertScoreImportOpen(true)}
            >
              Nhập bảng điểm
            </Button>
          </Tooltip>
        )}
        {!isOnline && (isAdmin() || isInstructor() || hasRole('ACADEMIC_ADMIN')) && (
          <Button loading={exportingRoster} onClick={() => void exportRoster()}>
            Xuất danh sách
          </Button>
        )}
        <Button onClick={() => void loadEnrollments()}>Tải lại</Button>
      </div>

      <Table
        rowKey="enrollmentId"
        rowClassName={(record) => (highlightId && record.enrollmentId === highlightId ? 'highlight-enrollment-row' : '')}
        columns={columns}
        dataSource={rows}
        loading={loading}
        locale={{
          emptyText: (
            <Text type="secondary">
              {isOnline ? 'Chưa có người mua khóa học này' : 'Khóa học chưa có học viên ghi danh'}
            </Text>
          ),
        }}
        pagination={{
          current: pageNumber + 1,
          pageSize,
          total,
          showSizeChanger: true,
          onChange: (page, size) => {
            setPageNumber(page - 1);
            setPageSize(size);
          },
        }}
        scroll={undefined}
      />

      <Modal
        title="Thông tin học viên"
        open={detailOpen}
        width={640}
        footer={<Button onClick={() => setDetailOpen(false)}>Đóng</Button>}
        onCancel={() => setDetailOpen(false)}
      >
        {selectedEnrollment && (
          <>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Mã ghi danh">#{selectedEnrollment.enrollmentId}</Descriptions.Item>
              <Descriptions.Item label="Hình thức">
                <Tag color={selectedEnrollment.enrollmentType === 'ONLINE' ? 'blue' : 'green'}>
                  {selectedEnrollment.enrollmentType}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={isOnline ? 'Người mua' : 'Học viên'} span={2}>
                {selectedEnrollment.studentName || 'Chưa có thông tin'}
              </Descriptions.Item>
              <Descriptions.Item label="Mã học viên">{selectedEnrollment.studentCode || 'Chưa có thông tin'}</Descriptions.Item>
              <Descriptions.Item label="Điện thoại">{selectedEnrollment.studentPhone || 'Chưa có thông tin'}</Descriptions.Item>
              <Descriptions.Item label="Email" span={2}>{selectedEnrollment.studentEmail || 'Chưa có thông tin'}</Descriptions.Item>
              <Descriptions.Item label="Khóa học" span={2}>
                {selectedEnrollment.courseTitle || `#${selectedEnrollment.courseId}`}
              </Descriptions.Item>
              <Descriptions.Item label={isOnline ? 'Ngày mua' : 'Ngày ghi danh'}>
                {selectedEnrollment.enrolledAt ? dayjs(selectedEnrollment.enrolledAt).format('DD/MM/YYYY HH:mm') : 'Chưa cập nhật'}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                {selectedEnrollment.status === 'COMPLETED' && selectedEnrollment.completionResult
                  ? <Tag color="purple">Hoàn thành ({selectedEnrollment.completionResult === 'PASSED' ? 'Đạt' : 'Không đạt'})</Tag>
                  : <EnrollmentStatusTag status={selectedEnrollment.status} />}
              </Descriptions.Item>
              <Descriptions.Item label="Hóa đơn" span={2}>
                {selectedEnrollment.invoiceCode || (selectedEnrollment.invoiceId ? `#${selectedEnrollment.invoiceId}` : 'Chưa có hóa đơn')}
              </Descriptions.Item>
              {selectedEnrollment.status === 'RESERVED' && (
                <Descriptions.Item label="Thời gian bảo lưu" span={2}>
                  <Space size={8}>
                    <span>
                      {selectedEnrollment.holdStartDate ? dayjs(selectedEnrollment.holdStartDate).format('DD/MM/YYYY') : 'Chưa cập nhật'}
                      {' → '}
                      {selectedEnrollment.holdEndDate ? dayjs(selectedEnrollment.holdEndDate).format('DD/MM/YYYY') : 'Chưa cập nhật'}
                    </span>
                    {isHoldOverdue(selectedEnrollment) && (
                      <Tag color="red" bordered={false}>Quá hạn – chờ chọn khóa chuyển</Tag>
                    )}
                  </Space>
                </Descriptions.Item>
              )}
              {selectedEnrollment.holdReason && (
                <Descriptions.Item label="Lý do bảo lưu" span={2}>{selectedEnrollment.holdReason}</Descriptions.Item>
              )}
              {selectedEnrollment.terminationReason && (
                <Descriptions.Item label="Lý do kết thúc" span={2}>{selectedEnrollment.terminationReason}</Descriptions.Item>
              )}
            </Descriptions>
            <Divider />
            <Button icon={<HistoryOutlined />} loading={historyLoading} onClick={() => void openHistory()}>
              Lịch sử thay đổi ghi danh
            </Button>
          </>
        )}
      </Modal>

      <Modal
        title="Lịch sử thay đổi ghi danh"
        open={historyOpen}
        loading={historyLoading}
        footer={<Button onClick={() => setHistoryOpen(false)}>Đóng</Button>}
        onCancel={() => setHistoryOpen(false)}
      >
        {history.length ? history.map((item) => (
          <div key={item.id} className="border-b py-2">
            <Tag>{item.oldStatus ? ENROLLMENT_STATUS_LABEL[item.oldStatus] : 'Mới'}</Tag>
            {' → '}
            <EnrollmentStatusTag status={item.newStatus} />
            {item.reason && <div>{item.reason}</div>}
            <Text type="secondary">{dayjs(item.changedAt).format('DD/MM/YYYY HH:mm')}</Text>
          </div>
        )) : <Text type="secondary">Chưa có lịch sử thay đổi ghi danh</Text>}
      </Modal>

      <Modal
        title="Chỉnh sửa ghi danh"
        open={editOpen}
        confirmLoading={saving}
        okText="Lưu thay đổi"
        cancelText="Hủy"
        onCancel={() => { setEditOpen(false); setSelectedEnrollment(null); form.resetFields(); }}
        onOk={() => form.submit()}
        destroyOnHidden
      >
        {selectedEnrollment && (
          <Descriptions className="mb-4" bordered size="small" column={2}>
            <Descriptions.Item label="Học viên">{selectedEnrollment.studentName || 'Chưa có thông tin'}</Descriptions.Item>
            <Descriptions.Item label="Mã học viên">{selectedEnrollment.studentCode || 'Chưa có thông tin'}</Descriptions.Item>
            <Descriptions.Item label="Email">{selectedEnrollment.studentEmail || 'Chưa có thông tin'}</Descriptions.Item>
            <Descriptions.Item label="Điện thoại">{selectedEnrollment.studentPhone || 'Chưa có thông tin'}</Descriptions.Item>
            <Descriptions.Item label="Trạng thái hiện tại">
              {selectedEnrollment.status === 'COMPLETED' && selectedEnrollment.completionResult
                ? <Tag color="purple">Hoàn thành ({selectedEnrollment.completionResult === 'PASSED' ? 'Đạt' : 'Không đạt'})</Tag>
                : <EnrollmentStatusTag status={selectedEnrollment.status} />}
            </Descriptions.Item>
          </Descriptions>
        )}
        <Form form={form} layout="vertical" onFinish={(values) => void saveEdit(values)}>
          <Form.Item name="editAction" label="Cập nhật trạng thái" rules={[{ required: true }]}>
            <Select
              options={selectedEnrollment?.status === 'PENDING'
                ? [
                    { value: 'reserve', label: 'Bảo lưu học viên' },
                    {
                      value: 'terminate',
                      label: 'Chuyển khóa trước khai giảng',
                      disabled: isOnline || courseStatus !== 'PUBLISHED',
                    },
                  ]
                : selectedEnrollment?.status === 'RESERVED'
                  ? [
                      { value: 'terminate', label: 'Chấm dứt ghi danh' },
                      ...(courseOngoing ? [{ value: 'restore-active', label: 'Khôi phục về Đang học' }] : []),
                    ]
                  : selectedEnrollment?.status === 'TERMINATED'
                    ? [
                        { value: 'restore-active', label: 'Khôi phục về Đang học' },
                        { value: 'restore-reserved', label: 'Khôi phục về Bảo lưu' },
                      ]
                : [
                    {
                      value: 'reserve',
                      label: 'Bảo lưu học viên',
                      disabled: !courseOngoing,
                    },
                    { value: 'terminate', label: 'Chấm dứt ghi danh' },
                  ]}
              onChange={() => {
                form.setFieldValue('reason', undefined);
                form.setFieldValue('terminationReasonCategory', undefined);
                form.setFieldValue('terminationReasonDetail', undefined);
                form.setFieldValue('targetCourseId', undefined);
              }}
            />
          </Form.Item>
          {(editAction === 'reserve' || editAction === 'restore-reserved') && (
            <>
              <Form.Item name="startDate" label="Bảo lưu từ ngày" rules={[{ required: true, message: 'Chọn ngày bắt đầu' }]}>
                <DatePicker className="w-full" format="DD/MM/YYYY" />
              </Form.Item>
              <Form.Item name="endDate" label="Bảo lưu đến ngày" rules={[{ required: true, message: 'Chọn ngày kết thúc' }]}>
                <DatePicker className="w-full" format="DD/MM/YYYY" />
              </Form.Item>
            </>
          )}
          {editAction === 'terminate'
            && (selectedEnrollment?.status === 'RESERVED' || selectedEnrollment?.status === 'PENDING') && (
            <>
              <Form.Item
                name="terminationReasonCategory"
                label="Lý do chấm dứt ghi danh"
                rules={[{ required: true, message: 'Chọn lý do chấm dứt ghi danh' }]}
              >
                <Select
                  placeholder="Chọn lý do"
                  options={(selectedEnrollment.status === 'PENDING'
                    ? ['Chuyển khóa']
                    : TERMINATE_REASON_PRESETS).map((reason) => ({ label: reason, value: reason }))}
                  onChange={(value) => {
                    if (value !== 'Lý do khác') form.setFieldValue('terminationReasonDetail', undefined);
                    if (value === 'Chuyển khóa') {
                      form.setFieldValue('targetCourseId', undefined);
                      void loadTransferCourses();
                    } else {
                      form.setFieldValue('targetCourseId', undefined);
                    }
                  }}
                />
              </Form.Item>
              {terminationReasonCategory === 'Chuyển khóa' && (
                <>
                  <Alert className="mb-3" type="info" showIcon message="Ghi danh cũ chuyển sang Chấm dứt ghi danh; hệ thống tạo ghi danh và hóa đơn 0đ cho khóa mới." />
                  <Form.Item name="targetCourseId" label="Khóa học tương đương" rules={[{ required: true, message: 'Chọn khóa học nhận chuyển' }]}>
                    <Select
                      showSearch
                      loading={loadingTransferCourses}
                      optionFilterProp="label"
                      placeholder="Chọn khóa OFFLINE đã xuất bản"
                      options={transferCourses.map((c) => ({
                        value: c.id,
                        label: `${c.code} · ${c.title}${c.startDate ? ` · khai giảng ${dayjs(c.startDate).format('DD/MM/YYYY')}` : ''}`,
                      }))}
                    />
                  </Form.Item>
                </>
              )}
              {terminationReasonCategory === 'Lý do khác' && (
                <Form.Item
                  name="terminationReasonDetail"
                  label="Lý do cụ thể"
                  rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập lý do chấm dứt ghi danh' }]}
                >
                  <Input.TextArea rows={3} placeholder="Nhập lý do chấm dứt ghi danh..." />
                </Form.Item>
              )}
            </>
          )}
          {(editAction === 'reserve' || editAction === 'restore-active' || editAction === 'restore-reserved'
            || (editAction === 'terminate'
              && selectedEnrollment?.status !== 'RESERVED'
              && selectedEnrollment?.status !== 'PENDING')) && (
            <Form.Item name="reason" label="Lý do" rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập lý do' }]}>
              <Input.TextArea rows={3} />
            </Form.Item>
          )}
          {editAction === 'terminate' && <Alert type="warning" showIcon message="Ghi danh sẽ chuyển sang Chấm dứt ghi danh và không thể tiếp tục học." />}
          {(editAction === 'restore-active' || editAction === 'restore-reserved') && (
            <Alert type="info" showIcon message="Khôi phục trạng thái do thao tác nhầm. Hệ thống sẽ lưu thao tác này vào lịch sử ghi danh." />
          )}
          {selectedEnrollment?.status === 'PENDING' && <Alert className="mt-3" type="info" showIcon message="Ghi danh chưa bảo lưu sẽ tự chuyển sang Đang học vào ngày khai giảng." />}
          {isHoldOverdue(selectedEnrollment) && (
            <Alert
              className="mt-3"
              type="warning"
              showIcon
              message={`Quá hạn bảo lưu – chờ chọn khóa chuyển (hạn đến ${dayjs(selectedEnrollment?.holdEndDate).format('DD/MM/YYYY')}).`}
            />
          )}
          {!courseOngoing && selectedEnrollment?.status === 'ACTIVE' && (
            <Alert className="mt-3" type="info" showIcon message="Chỉ có thể bảo lưu khi khóa học đang diễn ra." />
          )}
        </Form>
      </Modal>

      <ReopenCompletionModal
        open={reopenOpen}
        studentName={selectedEnrollment?.studentName || (selectedEnrollment ? `Ghi danh #${selectedEnrollment.enrollmentId}` : undefined)}
        loading={reopening}
        onCancel={() => { setReopenOpen(false); setSelectedEnrollment(null); }}
        onSubmit={saveReopenCompletion}
      />

      <Modal
        title="Xét kết quả hoàn thành"
        open={completionReviewOpen}
        width="min(1280px, calc(100vw - 32px))"
        style={{ top: 16, maxWidth: 'calc(100vw - 16px)' }}
        onCancel={() => setCompletionReviewOpen(false)}
        footer={(
          <Space>
            <Button onClick={() => setCompletionReviewOpen(false)}>Đóng</Button>
            <Button type="primary" loading={completionReviewSaving} onClick={() => void saveCompletionReview()}>
              Lưu kết quả đã chọn
            </Button>
          </Space>
        )}
      >
        <Table<EnrollmentResponse>
          rowKey="enrollmentId"
          size="small"
          loading={completionReviewLoading}
          dataSource={completionReviewRows}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          scroll={{ x: 'max-content', y: Math.max(220, window.innerHeight - 300) }}
          locale={{ emptyText: 'Không có học viên cần xét hoàn thành.' }}
          columns={[
            { title: 'STT', width: 52, align: 'center', render: (_: unknown, __: EnrollmentResponse, index: number) => index + 1 },
            { title: 'Mã HV', dataIndex: 'studentCode', width: 120, render: (v: string) => v || '—' },
            { title: 'Học viên', dataIndex: 'studentName', width: 150, ellipsis: true, render: (v: string) => v || '—' },
            ...completionScoreKeys.map((key) => ({
              key: `score-${key}`,
              title: key === 'overall'
                ? 'Overall'
                : key === 'total' || key === 'TOTAL'
                  ? 'Tổng'
                  : key.charAt(0).toUpperCase() + key.slice(1),
              width: 100,
              align: 'center' as const,
              render: (_: unknown, row: EnrollmentResponse) => {
                const score = docByEnrollmentId.get(row.enrollmentId)?.scores?.[key];
                return score == null || score === ''
                  ? <Text type="secondary">—</Text>
                  : <Tag color="blue">{String(score)}</Tag>;
              },
            })),
            {
              title: 'Tiến độ tham gia',
              width: 145,
              render: (_: unknown, row: EnrollmentResponse) => {
                const attendance = completionAttendance?.students.find((item) => item.enrollmentId === row.enrollmentId)?.summary;
                const totalSessions = completionAttendance?.conductedSessions ?? 0;
                const present = attendance?.present ?? 0;
                const percent = totalSessions ? Math.round((present / totalSessions) * 100) : 100;
                return (
                  <div>
                    <div className="flex justify-between">
                      <Text>{present}/{totalSessions} buổi</Text>
                      <Text type="secondary">{percent}%</Text>
                    </div>
                    <Progress percent={percent} size="small" showInfo={false} />
                  </div>
                );
              },
            },
            {
              title: <Tooltip title="Đủ điều kiện khi khóa học đã kết thúc, bảng điểm được duyệt, học viên có điểm và đã điểm danh đủ các buổi, không vượt ngưỡng vắng tối đa.">Điều kiện xét</Tooltip>,
              width: 150,
              render: (_: unknown, row: EnrollmentResponse) => row.status === 'COMPLETED'
                ? <Tag color="purple">Đã hoàn thành</Tag>
                : row.completionEligible
                  ? <Tag color="success">Đủ điều kiện</Tag>
                  : <Tooltip title={row.completionBlockedReason || 'Chưa đủ điều kiện'}><Tag color="warning">Chưa đủ</Tag></Tooltip>,
            },
            {
              title: 'Kết quả / thao tác',
              width: 170,
              render: (_: unknown, row: EnrollmentResponse) => (
                row.status === 'COMPLETED' ? (
                  <Tooltip title="Hoàn tác xét hoàn thành">
                    <Button size="small" icon={<UndoOutlined />} onClick={() => openReopenCompletion(row)}>
                      Hoàn tác
                    </Button>
                  </Tooltip>
                ) : <Select
                  allowClear
                  placeholder="Chọn kết quả"
                  className="w-full"
                  value={completionChoices[row.enrollmentId]}
                  onChange={(value) => setCompletionChoices((prev) => ({ ...prev, [row.enrollmentId]: value }))}
                  options={[
                    { value: 'PASSED', label: 'Đạt' },
                    { value: 'FAILED', label: 'Không đạt' },
                  ]}
                  disabled={!canCompleteEnrollment(row)}
                />
              ),
            },
          ]}
        />
      </Modal>

      <Modal
        title="Bảng điểm tổng thể"
        open={scoreSheetOpen}
        width={1100}
        footer={(
          <div className="flex flex-wrap items-center justify-end gap-2">
            {hasCertificateType && (
              <GradeReviewActions
                gradeReviewStatus={gradeReviewStatus}
                recalling={recallingGradeReview}
                onRecall={() => void handleRecallGradeReview()}
              />
            )}
            {hasCertificateType && (canSubmitGradeReview ? (
                <Popconfirm
                  title={gradeReviewStatus?.status === 'REJECTED'
                    ? 'Gửi lại bảng điểm này để Admin/Quản lý học vụ duyệt?'
                    : 'Đồng ý gửi duyệt bảng điểm đến Admin/Quản lý học vụ?'}
                  onConfirm={() => void handleSubmitGradeReview()}
                  okText="Gửi duyệt"
                  cancelText="Hủy"
                >
                  <Button type="primary" icon={<SendOutlined />} loading={submittingGradeReview}>
                    {gradeReviewStatus?.status === 'REJECTED' ? 'Gửi duyệt lại' : 'Gửi duyệt bảng điểm'}
                  </Button>
                </Popconfirm>
              ) : (
                <Tooltip title={gradeReviewStatus?.status === 'APPROVED'
                  ? 'Bảng điểm đã được duyệt.'
                  : gradeReviewStatus?.status === 'PENDING_APPROVAL'
                    ? 'Bảng điểm đang chờ duyệt.'
                    : !canManageScores
                      ? 'Bạn không có quyền gửi duyệt bảng điểm.'
                      : 'Chỉ gửi duyệt bảng điểm khi khóa học đang diễn ra hoặc đã kết thúc.'}>
                  <span>
                    <Button type="primary" icon={<SendOutlined />} disabled>
                      {gradeReviewStatus?.status === 'REJECTED' ? 'Gửi duyệt lại' : 'Gửi duyệt bảng điểm'}
                    </Button>
                  </span>
                </Tooltip>
              ))}
            <Button onClick={() => {
              setScoreSheetOpen(false);
              setGradeReviewNotificationOpen(false);
            }}>Đóng</Button>
          </div>
        )}
        onCancel={() => {
          setScoreSheetOpen(false);
          setGradeReviewNotificationOpen(false);
        }}
      >
        {gradeReviewNotificationOpen && (
          <Alert
            className="mb-3"
            showIcon
            type={gradeReviewStatus?.status === 'REJECTED' ? 'warning' : 'info'}
            message="Trạng thái phê duyệt bảng điểm đã được cập nhật"
            description={gradeReviewStatus?.status === 'REJECTED'
              ? `Bảng điểm bị từ chối${gradeReviewStatus.rejectReason ? `: ${gradeReviewStatus.rejectReason}` : '.'}`
              : gradeReviewStatus?.status === 'APPROVED'
                ? 'Bảng điểm đã được Admin phê duyệt.'
                : 'Đang tải trạng thái mới nhất từ Admin.'}
          />
        )}
        <Table
          rowKey="enrollmentId"
          size="small"
          pagination={false}
          scroll={{ x: 'max-content', y: 420 }}
          dataSource={rows}
          columns={(() => {
            const keySet = new Set<string>();
            rows.forEach((row) => {
              const doc = docByEnrollmentId.get(row.enrollmentId);
              Object.keys(doc?.scores || {}).forEach((k) => {
                keySet.add(k);
              });
            });
            const preferred = ['listening', 'reading', 'writing', 'speaking', 'overall', 'total', 'TOTAL', 'certificateScore', 'score'];
            const orderedKeys = [
              ...preferred.filter((k) => keySet.has(k)),
              ...Array.from(keySet).filter((k) => !preferred.includes(k)).sort(),
            ];
            const baseCols: ColumnsType<EnrollmentResponse> = [
              {
                title: 'STT',
                width: 56,
                align: 'center' as const,
                render: (_: unknown, __: EnrollmentResponse, index: number) => pageNumber * pageSize + index + 1,
              },
              { title: 'Học viên', width: 180, render: (_: unknown, row: EnrollmentResponse) => row.studentName || `#${row.enrollmentId}` },
              { title: 'Mã HV', dataIndex: 'studentCode', width: 130, render: (v: string) => v || '?' },
            ];
            const scoreCols: ColumnsType<EnrollmentResponse> = orderedKeys.map((key) => ({
              title: key === 'certificateScore' ? 'Điểm CC' : key === 'overall' ? 'Overall' : key === 'total' || key === 'TOTAL' ? 'Tổng' : key.charAt(0).toUpperCase() + key.slice(1),
              key,
              width: 100,
              align: 'center' as const,
              render: (_: unknown, row: EnrollmentResponse) => {
                const val = docByEnrollmentId.get(row.enrollmentId)?.scores?.[key];
                if (val === null || val === undefined || val === '') return <Text type="secondary">?</Text>;
                return <span className="font-semibold">{typeof val === 'number' ? val : String(val)}</span>;
              },
            }));
            const tailCols: ColumnsType<EnrollmentResponse> = [
              {
                title: 'Trạng thái bảng điểm',
                width: 160,
                render: (_: unknown, row: EnrollmentResponse) => {
                  const reviewStatus = gradeReviewStatus?.status;
                  const reviewStatusMap: Partial<Record<GradeReviewStatusResponse['status'], { color: string; label: string }>> = {
                    PENDING_APPROVAL: { color: 'orange', label: 'Chờ duyệt' },
                    APPROVED: { color: 'green', label: 'Đã duyệt' },
                    REJECTED: { color: 'red', label: 'Bị từ chối' },
                  };
                  const reviewStatusTag = reviewStatus ? reviewStatusMap[reviewStatus] : undefined;
                  if (reviewStatusTag) return <Tag color={reviewStatusTag.color}>{reviewStatusTag.label}</Tag>;

                  const doc = docByEnrollmentId.get(row.enrollmentId);
                  if (!doc) return <Tag>Chưa có bản nháp</Tag>;
                  const map: Record<string, { color: string; label: string }> = {
                    DRAFT: { color: 'default', label: 'Bản nháp' },
                    PENDING_APPROVAL: { color: 'orange', label: 'Chờ duyệt' },
                    ISSUED: { color: 'green', label: 'Đã phát hành' },
                    REVOKED: { color: 'red', label: 'Đã thu hồi' },
                  };
                  const m = map[doc.status] || { color: 'default', label: doc.status };
                  return <Tag color={m.color}>{m.label}</Tag>;
                },
              },
            ];
            return [...baseCols, ...scoreCols, ...tailCols];
          })()}
        />
      </Modal>

      <IssuedDocumentFormDrawer
        open={certDrawerOpen}
        loading={certDrawerSaving}
        editingDoc={editingCertDoc}
        targetEnrollment={targetCertEnrollment}
        certificateTypeId={certificateTypeId}
        certificateTypeCode={certificateTypeCode}
        course={course}
        scoreEditingLocked={certificateScoreLocked}
        defaultKind={certificateTypeId || certificateTypeCode ? 'CERTIFICATE' : 'TRANSCRIPT'}
        onCancel={() => {
          setCertDrawerOpen(false);
          setEditingCertDoc(null);
          setTargetCertEnrollment(null);
        }}
        onCreateDraft={handleCreateCertDraft}
        onUpdateDraft={handleUpdateCertDraft}
      />

      <CertificateScoreImportModal
        open={certScoreImportOpen}
        courseId={courseId}
        courseCode={course?.code}
        certificateTypeName={course?.certificateTypeName}
        locked={certificateScoreLocked}
        onClose={() => setCertScoreImportOpen(false)}
        onSuccess={loadCourseDocuments}
      />
    </Space>
  );
}
