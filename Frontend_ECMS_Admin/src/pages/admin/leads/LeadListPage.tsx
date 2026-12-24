import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Space,
  Select,
  Modal,
  Form,
  Input,
  Drawer,
  Descriptions,
  Timeline,
  Tag,
  Tabs,
  InputNumber,
  Card,
  Row,
  Col,
  Typography,
  Tooltip,
  Alert,
  Divider,
  Badge,
  Dropdown,
  DatePicker,
} from 'antd';
import dayjs from 'dayjs';
import {
  PlusOutlined,
  EyeOutlined,
  ReloadOutlined,
  UserSwitchOutlined,
  CommentOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FormOutlined,
  TeamOutlined,
  ClockCircleOutlined,
  HourglassOutlined,
  PhoneOutlined,
  MailOutlined,
  TrophyOutlined,
  BookOutlined,
  UserOutlined,
  ClearOutlined,
  MessageOutlined,
  CalendarOutlined,
  FileTextOutlined,
  MoreOutlined,
  DollarOutlined,
  BarChartOutlined,
  RobotOutlined,
  CopyOutlined,
  FileExcelOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import toast from 'react-hot-toast';

import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import DataTable from '@/components/common/DataTable';
import StatusTag from '@/components/common/StatusTag';
import DateDisplay from '@/components/common/DateDisplay';
import UserAvatar from '@/components/common/UserAvatar';
import StatsCard from '@/components/common/StatsCard';
import CreateInvoiceFromLeadModal from '@/components/tuition/CreateInvoiceFromLeadModal';
import LeadImportModal from '@/components/lead/LeadImportModal';
import { useTranslation } from '@/hooks/useTranslation';
import { useAuth } from '@/hooks/useAuth';

import { leadApi } from '@/services/api/leads';
import { studentApi } from '@/services/api/students';
import { courseApi } from '@/services/api/course';
import type { CourseResponse } from '@/services/types/course/course';
import type {
  Lead,
  LeadDetail,
  LeadStatus,
  LeadCreatePayload,
  LeadInteractionCreatePayload,
  LeadPlacementTestCreatePayload,
  InteractionType,
  Consultant,
  LeadAIInsights,
} from '@/services/types/lead';

const { Option } = Select;
const { TextArea } = Input;
const { Text, Title } = Typography;

interface LeadStats {
  total: number;
  newCount: number;
  queueCount: number;
  consultedCount: number;
}

const getCleanCourseName = (title?: string) =>
  (title || '').split('-')[0].trim();

const LeadListPage = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user, isConsultant } = useAuth();
  const isTvv = user?.roleCode === 'LEAD' || user?.roleCode === 'CONSULTANT' || Boolean(isConsultant?.());
  const [searchParams, setSearchParams] = useSearchParams();

  // ══════════════════════════════════════════════════════════════
  // STATE
  // ══════════════════════════════════════════════════════════════
  const [data, setData] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeadStatus | undefined>();
  const [courseFilter, setCourseFilter] = useState<string | undefined>();
  const [consultantFilter, setConsultantFilter] = useState<number | undefined>();
  const [inQueueFilter, setInQueueFilter] = useState<boolean | undefined>();
  const [needContactFilter, setNeedContactFilter] = useState(false);
  const [invoiceFilter, setInvoiceFilter] = useState<boolean | undefined>();
  const [demandFilter, setDemandFilter] = useState<string | undefined>();
  const [courses, setCourses] = useState<CourseResponse[]>([]);

  const [consultants, setConsultants] = useState<Consultant[]>([]);

  // Load real consultants directly from backend
  useEffect(() => {
    leadApi
      .getConsultants()
      .then((res) => {
        if (res && res.length > 0) {
          setConsultants(res);
        }
      })
      .catch((err) => {
        console.error('Không thể tải danh sách tư vấn viên:', err);
      });
  }, []);

  // Load courses for course filter dropdown
  useEffect(() => {
    courseApi
      .search({ page: 0, size: 500 })
      .then((res) => {
        if (res?.content) {
          setCourses(res.content);
        }
      })
      .catch(() => {});
  }, []);

  // Metrics
  const [stats, setStats] = useState<LeadStats>({
    total: 0,
    newCount: 0,
    queueCount: 0,
    consultedCount: 0,
  });

  // Modals & Drawer
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [interactionModalVisible, setInteractionModalVisible] = useState(false);
  const [placementTestModalVisible, setPlacementTestModalVisible] = useState(false);
  const [convertModalVisible, setConvertModalVisible] = useState(false);
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [invoiceModalVisible, setInvoiceModalVisible] = useState(false);
  const [invoiceLead, setInvoiceLead] = useState<Lead | null>(null);
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [followUpModalVisible, setFollowUpModalVisible] = useState(false);

  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [leadDetail, setLeadDetail] = useState<LeadDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [aiInsights, setAiInsights] = useState<LeadAIInsights | null>(null);
  const [aiInsightsLoading, setAiInsightsLoading] = useState(false);

  const [createForm] = Form.useForm();
  const [assignForm] = Form.useForm();
  const [interactionForm] = Form.useForm();
  const [placementTestForm] = Form.useForm();
  const [convertForm] = Form.useForm();
  const [followUpForm] = Form.useForm();

  // Watch result for Interaction Form (để bắt buộc lý do từ chối nếu result = REJECTED)
  const interactionResult = Form.useWatch('result', interactionForm);
  const testStatus = Form.useWatch('testStatus', placementTestForm);

  // ══════════════════════════════════════════════════════════════
  // FETCH STATS
  // ══════════════════════════════════════════════════════════════
  const fetchStats = useCallback(async () => {
    try {
      const baseParams = isTvv && user?.accountId ? { consultantId: user.accountId } : {};
      const [allRes, newRes, inProgressRes, queueRes, consultedRes] = await Promise.all([
        leadApi.search({ page: 0, size: 1, ...baseParams }),
        leadApi.search({ page: 0, size: 1, status: 'NEW', ...baseParams }),
        leadApi.search({ page: 0, size: 1, status: 'IN_PROGRESS', ...baseParams }),
        leadApi.search({ page: 0, size: 1, inQueue: true }),
        leadApi.search({ page: 0, size: 1, status: 'CONSULTED', ...baseParams }),
      ]);
      setStats({
        total: allRes.totalElements,
        newCount: isTvv
          ? newRes.totalElements + inProgressRes.totalElements
          : newRes.totalElements,
        queueCount: queueRes.totalElements,
        consultedCount: consultedRes.totalElements,
      });
    } catch {
      // Fallback silently if stats endpoint or params fail
    }
  }, [isTvv, user?.accountId]);

  // Options lọc khóa học: chỉ giữ phần tên trước dấu '-' và loại bỏ trùng lặp
  const courseFilterOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: Array<{ value: string; label: string }> = [];
    for (const c of courses) {
      const name = getCleanCourseName(c.title);
      if (name && !seen.has(name)) {
        seen.add(name);
        opts.push({ value: name, label: name });
      }
    }
    return opts;
  }, [courses]);

  const fetchSeqRef = useRef(0);

  // ══════════════════════════════════════════════════════════════
  // FETCH DATA
  // ══════════════════════════════════════════════════════════════
  const fetchData = useCallback(async () => {
    const reqSeq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const effectiveConsultantId = isTvv && user?.accountId ? user.accountId : consultantFilter;
      const baseParams = {
        search: keyword.trim() || undefined,
        status: statusFilter,
        consultantId: effectiveConsultantId,
        inQueue: inQueueFilter,
        hasOpenInvoice: invoiceFilter,
        sortBy: 'createdAt',
        direction: 'desc' as const,
      };

      if (!courseFilter) {
        if (needContactFilter && !statusFilter) {
          const [newRes, inProgressRes] = await Promise.all([
            leadApi.search({ ...baseParams, status: 'NEW', page: 0, size: 500 }),
            leadApi.search({ ...baseParams, status: 'IN_PROGRESS', page: 0, size: 500 }),
          ]);
          if (reqSeq !== fetchSeqRef.current) return;
          const mergedMap = new Map<number, Lead>();
          for (const item of [...(newRes.content || []), ...(inProgressRes.content || [])]) {
            mergedMap.set(item.id, item);
          }
          const merged = Array.from(mergedMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setTotal(merged.length);
          setData(merged.slice(page * pageSize, (page + 1) * pageSize));
        } else {
          const res = await leadApi.search({
            ...baseParams,
            page,
            size: pageSize,
          });
          if (reqSeq !== fetchSeqRef.current) return;
          setData(res.content);
          setTotal(res.totalElements);
        }
      } else {
        const matchedCourseIds = courses
          .filter((c) => getCleanCourseName(c.title) === courseFilter)
          .map((c) => c.id);

        if (matchedCourseIds.length === 0) {
          if (reqSeq !== fetchSeqRef.current) return;
          setData([]);
          setTotal(0);
        } else if (matchedCourseIds.length === 1) {
          const res = await leadApi.search({
            ...baseParams,
            courseId: matchedCourseIds[0],
            page,
            size: pageSize,
          });
          if (reqSeq !== fetchSeqRef.current) return;
          setData(res.content);
          setTotal(res.totalElements);
        } else {
          const responses = await Promise.all(
            matchedCourseIds.map((id) =>
              leadApi.search({
                ...baseParams,
                courseId: id,
                page: 0,
                size: 1000,
              })
            )
          );
          if (reqSeq !== fetchSeqRef.current) return;
          const mergedMap = new Map<number, Lead>();
          for (const res of responses) {
            for (const item of res.content || []) {
              mergedMap.set(item.id, item);
            }
          }
          const merged = Array.from(mergedMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setTotal(merged.length);
          setData(merged.slice(page * pageSize, (page + 1) * pageSize));
        }
      }
    } catch (err) {
      if (reqSeq !== fetchSeqRef.current) return;
      const e = err as { message?: string };
      toast.error(e?.message || 'Không thể tải danh sách Lead');
      setData([]);
      setTotal(0);
    } finally {
      if (reqSeq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [page, pageSize, keyword, statusFilter, needContactFilter, courseFilter, courses, consultantFilter, inQueueFilter, invoiceFilter, isTvv, user?.accountId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleKeywordChange = useCallback((kw: string) => {
    setKeyword((prev) => {
      if (prev !== kw) setPage(0);
      return kw;
    });
  }, []);

  const handleStatusChange = (val?: LeadStatus) => {
    setNeedContactFilter(false);
    setStatusFilter(val);
    setPage(0);
  };

  const handleCourseChange = (val?: string) => {
    setCourseFilter(val);
    setPage(0);
  };

  const handleConsultantChange = (val?: number) => {
    setConsultantFilter(val);
    setPage(0);
  };

  const handleQueueChange = (val?: boolean) => {
    setInQueueFilter(val);
    setPage(0);
  };

  const handleInvoiceFilterChange = (val?: boolean) => {
    setInvoiceFilter(val);
    setPage(0);
  };

  const handleOpenInvoice = (lead: Lead) => {
    setInvoiceLead(lead);
    setInvoiceModalVisible(true);
  };

  // Đồng bộ điểm tiềm năng giữa Drawer chi tiết và bảng danh sách
  useEffect(() => {
    if (!selectedLead) return;
    setData((prev) =>
      prev.map((item) =>
        item.id === selectedLead.id &&
        (item.leadScore !== selectedLead.leadScore || item.leadScoreTier !== selectedLead.leadScoreTier)
          ? {
              ...item,
              leadScore: selectedLead.leadScore,
              leadScoreTier: selectedLead.leadScoreTier,
            }
          : item
      )
    );
  }, [selectedLead]);

  const handleRefresh = () => {
    fetchData();
    fetchStats();
    toast.success('Đã cập nhật dữ liệu mới nhất');
  };

  const handleResetFilters = () => {
    setKeyword('');
    setStatusFilter(undefined);
    setNeedContactFilter(false);
    setCourseFilter(undefined);
    setConsultantFilter(undefined);
    setInQueueFilter(undefined);
    setInvoiceFilter(undefined);
    setPage(0);
  };

  const loadLeadDetail = useCallback(async (leadId: number, openDrawerOnSuccess = false) => {
    setDetailLoading(true);
    try {
      const detail = await leadApi.getDetailById(leadId);
      // Nếu là Tư vấn viên: không mở Drawer nếu Lead đã được TVV khác nhận hoặc chưa được phân công cho mình
      if (isTvv && user?.accountId && detail.assignedConsultantId !== user.accountId) {
        setDetailDrawerVisible(false);
        setLeadDetail(null);
        setSelectedLead(null);
        toast(
          detail.assignedConsultantId
            ? `Khách hàng #${detail.id} đã được ${detail.assignedConsultantName || 'tư vấn viên khác'} tiếp nhận.`
            : `Khách hàng #${detail.id} chưa được phân công cho bạn.`,
          { icon: 'ℹ️' }
        );
        return;
      }
      setLeadDetail(detail);
      setSelectedLead(detail);
      if (openDrawerOnSuccess) {
        setDetailDrawerVisible(true);
      }
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Không thể tải chi tiết Lead');
      if (openDrawerOnSuccess) {
        setDetailDrawerVisible(false);
      }
    } finally {
      setDetailLoading(false);
    }
  }, [isTvv, user?.accountId]);

  // Deep-link từ thông báo chuông (?leadId=123 hoặc ?id=123)
  useEffect(() => {
    const rawId = searchParams.get('leadId') || searchParams.get('id');
    if (rawId) {
      const leadIdNum = Number(rawId);
      if (!isNaN(leadIdNum) && leadIdNum > 0) {
        void loadLeadDetail(leadIdNum, true);
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('leadId');
        newParams.delete('id');
        setSearchParams(newParams, { replace: true });
      }
    }
  }, [searchParams, setSearchParams, loadLeadDetail]);

  const handleOpenDetail = (lead: Lead) => {
    setSelectedLead(lead);
    setAiInsights(null);
    setDetailDrawerVisible(true);
    void loadLeadDetail(lead.id);
  };

  const handleFetchAIInsights = async (leadId: number) => {
    setAiInsightsLoading(true);
    try {
      const data = await leadApi.getAIInsights(leadId);
      setAiInsights(data);
    } catch (err: unknown) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Không thể phân tích AI cho Lead');
    } finally {
      setAiInsightsLoading(false);
    }
  };

  // ══════════════════════════════════════════════════════════════
  // HANDLERS
  // ══════════════════════════════════════════════════════════════
  const handleCreateLead = async (values: LeadCreatePayload) => {
    try {
      await leadApi.create(values);
      toast.success('Tiếp nhận Lead mới thành công');
      setCreateModalVisible(false);
      createForm.resetFields();
      fetchData();
      fetchStats();
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Tạo Lead thất bại');
    }
  };

  const handleAssignConsultant = async (values: { consultantId: number; reason?: string }) => {
    if (!selectedLead) return;
    try {
      await leadApi.assignConsultant(selectedLead.id, values);
      toast.success('Phân công tư vấn viên thành công');
      setAssignModalVisible(false);
      assignForm.resetFields();
      fetchData();
      fetchStats();
      if (detailDrawerVisible) loadLeadDetail(selectedLead.id);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Phân công thất bại');
    }
  };

  const handleLogInteraction = async (
    values: Omit<LeadInteractionCreatePayload, 'nextFollowUpAt'> & {
      nextFollowUpAt?: dayjs.Dayjs | string | null;
    }
  ) => {
    if (!selectedLead) return;
    try {
      const formattedFollowUp = values.nextFollowUpAt
        ? dayjs(values.nextFollowUpAt).format('YYYY-MM-DDTHH:mm:ss')
        : undefined;
      const payload: LeadInteractionCreatePayload = {
        interactionType: values.interactionType,
        result: values.result,
        rejectReason: values.rejectReason,
        notes: values.notes,
        nextFollowUpAt: formattedFollowUp,
      };
      await leadApi.logInteraction(selectedLead.id, payload);
      if (formattedFollowUp) {
        // Khi có lịch hẹn gọi lại (chưa từ chối): giữ trạng thái IN_PROGRESS để vẫn nằm trong nhóm "Cần tư vấn / gọi lại"
        const keepInProgress = values.result !== 'REJECTED';
        try {
          await leadApi.update(selectedLead.id, {
            nextFollowUpAt: formattedFollowUp,
            ...(keepInProgress ? { status: 'IN_PROGRESS' as LeadStatus } : {}),
          });
        } catch {
          try {
            await leadApi.update(selectedLead.id, { nextFollowUpAt: formattedFollowUp });
          } catch {
            // Fallback nếu endpoint logInteraction đã tự cập nhật nextFollowUpAt
          }
        }
      }
      // Tự động trả trạng thái TVV từ BUSY về AVAILABLE sau khi lưu ghi tương tác xong
      if (isTvv) {
        try {
          const statusRes = await leadApi.getWorkStatus();
          if ((statusRes?.workStatus || '').toUpperCase() === 'BUSY') {
            await leadApi.updateWorkStatus('AVAILABLE');
            window.dispatchEvent(
              new CustomEvent('CONSULTANT_WORK_STATUS_CHANGED', { detail: 'AVAILABLE' })
            );
          }
        } catch {
          // Không chặn luồng chính nếu cập nhật trạng thái gặp lỗi
        }
      }
      toast.success('Ghi nhận tương tác thành công');
      setInteractionModalVisible(false);
      interactionForm.resetFields();
      fetchData();
      fetchStats();
      if (detailDrawerVisible) loadLeadDetail(selectedLead.id);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Ghi nhận thất bại');
    }
  };

  const handleSaveFollowUp = async (values: { nextFollowUpAt?: dayjs.Dayjs | null }) => {
    if (!selectedLead) return;
    try {
      const formatted = values.nextFollowUpAt
        ? dayjs(values.nextFollowUpAt).format('YYYY-MM-DDTHH:mm:ss')
        : null;
      try {
        await leadApi.update(selectedLead.id, {
          nextFollowUpAt: formatted,
          ...(formatted ? { status: 'IN_PROGRESS' as LeadStatus } : {}),
        });
      } catch {
        await leadApi.update(selectedLead.id, { nextFollowUpAt: formatted });
      }
      toast.success(t('lead.followUp.saved'));
      setFollowUpModalVisible(false);
      followUpForm.resetFields();
      fetchData();
      fetchStats();
      if (detailDrawerVisible) loadLeadDetail(selectedLead.id);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Cập nhật lịch hẹn thất bại');
    }
  };

  const handleRecordPlacementTest = async (values: LeadPlacementTestCreatePayload) => {
    if (!selectedLead) return;
    try {
      await leadApi.recordPlacementTest(selectedLead.id, values);
      toast.success('Ghi nhận đánh giá đầu vào thành công');
      setPlacementTestModalVisible(false);
      placementTestForm.resetFields();
      fetchData();
      if (detailDrawerVisible) loadLeadDetail(selectedLead.id);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Ghi nhận test thất bại');
    }
  };

  const handleConvertToStudent = async (values: { courseId?: number; classId?: number; note?: string }) => {
    if (!selectedLead) return;
    try {
      const res = await studentApi.convertFromLead({
        leadId: selectedLead.id,
        courseId: values.courseId || selectedLead.courseId,
        classId: values.classId,
        note: values.note,
      });
      toast.success(`Chuyển đổi thành công! Mã học viên: ${res.studentCode}`);
      setConvertModalVisible(false);
      convertForm.resetFields();
      fetchData();
      fetchStats();
      if (detailDrawerVisible) loadLeadDetail(selectedLead.id);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Chuyển đổi học viên thất bại');
    }
  };

  const handleCloseLead = async (id: number) => {
    try {
      await leadApi.delete(id);
      toast.success('Đã cập nhật đóng tư vấn Lead');
      fetchData();
      fetchStats();
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Thao tác thất bại');
    }
  };

  // Helper helper icons for interaction types
  const renderInteractionIcon = (type: InteractionType) => {
    switch (type) {
      case 'CALL':
        return <PhoneOutlined style={{ color: '#1677ff' }} />;
      case 'MEETING':
        return <TeamOutlined style={{ color: '#52c41a' }} />;
      case 'CHAT':
        return <MessageOutlined style={{ color: '#722ed1' }} />;
      case 'EMAIL':
        return <MailOutlined style={{ color: '#fa8c16' }} />;
      default:
        return <CommentOutlined style={{ color: '#8c8c8c' }} />;
    }
  };

  // ══════════════════════════════════════════════════════════════
  // COLUMNS
  // ══════════════════════════════════════════════════════════════
  const filteredData = useMemo(() => {
    if (!demandFilter) return data;
    return data.filter((item) => {
      const isBuyNow = item.sourceName?.includes('Mua ngay') || item.note?.toLowerCase().includes('mua');
      if (demandFilter === 'BUY_NOW_PENDING') {
        return isBuyNow && !item.hasPaidInvoice;
      }
      if (demandFilter === 'BUY_NOW_PAID') {
        return isBuyNow && !!item.hasPaidInvoice;
      }
      if (demandFilter === 'CONSULTATION') {
        return !isBuyNow;
      }
      return true;
    });
  }, [data, demandFilter]);

  const columns: ColumnsType<Lead> = useMemo(
    () => [
      {
        title: t('lead.code'),
        dataIndex: 'id',
        width: 75,
        render: (id: number, record: Lead) => (
          <Tag
            color="default"
            style={{
              fontFamily: 'monospace',
              fontWeight: 700,
              fontSize: 12,
              borderRadius: 6,
              padding: '2px 8px',
              cursor: 'pointer',
              background: '#f8fafc',
              borderColor: '#e2e8f0',
              color: '#475569',
            }}
            onClick={() => handleOpenDetail(record)}
          >
            #{String(id).padStart(4, '0')}
          </Tag>
        ),
      },
      {
        title: t('lead.customer'),
        key: 'customer',
        width: 220,
        render: (_, record: Lead) => (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <UserAvatar name={record.fullName} size={36} />
            <div className="min-w-0">
              <div
                className="font-semibold text-sm text-slate-900 cursor-pointer leading-snug hover:text-blue-600 transition-colors"
                onClick={() => handleOpenDetail(record)}
              >
                {record.fullName}
              </div>
              <div className="flex items-center gap-2.5 mt-1">
                {record.phone && (
                  <a
                    href={`tel:${record.phone}`}
                    className="text-xs text-slate-500 hover:text-blue-600 inline-flex items-center gap-1 transition-colors"
                  >
                    <PhoneOutlined className="text-[11px] text-slate-400" />
                    {record.phone}
                  </a>
                )}
                {record.email && (
                  <a
                    href={`mailto:${record.email}`}
                    className="text-xs text-slate-500 hover:text-blue-600 inline-flex items-center gap-1 transition-colors"
                  >
                    <MailOutlined className="text-[11px] text-slate-400" />
                    {record.email}
                  </a>
                )}
              </div>
              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                {record.sourceName?.includes('Mua ngay') || record.note?.toLowerCase().includes('mua') ? (
                  record.hasPaidInvoice ? (
                    <Tooltip title={record.hasEnrollment
                      ? 'Khách đã thanh toán và ghi danh thành công.'
                      : 'Đã nhận thanh toán; hệ thống đang hoàn tất ghi danh.'}>
                      <Tag color="success" style={{ margin: 0, fontSize: 11, borderRadius: 4, fontWeight: 600 }}>
                        ⚡ Mua ngay · Đã thanh toán
                      </Tag>
                    </Tooltip>
                  ) : (
                    <Tooltip title="Khách đặt mua online nhưng chưa thanh toán xong VNPAY / gặp trục trặc. TVV cần liên hệ hỗ trợ thanh toán!">
                      <Tag color="warning" style={{ margin: 0, fontSize: 11, borderRadius: 4, fontWeight: 600 }}>
                        ⚠️ Mua ngay · Chờ thanh toán
                      </Tag>
                    </Tooltip>
                  )
                ) : (
                  <Tooltip title="Khách hàng đăng ký để lại thông tin cần tư vấn khóa học.">
                    <Tag color="blue" style={{ margin: 0, fontSize: 11, borderRadius: 4, fontWeight: 500 }}>
                      📞 Đăng ký tư vấn
                    </Tag>
                  </Tooltip>
                )}
                {record.nextFollowUpAt && (() => {
                  const followUpTime = dayjs(record.nextFollowUpAt);
                  const isOverdue = followUpTime.isBefore(dayjs());
                  const isSoon = !isOverdue && followUpTime.diff(dayjs(), 'minute') <= 30;
                  return (
                    <Tooltip
                      title={`${t('lead.followUp.label')}: ${followUpTime.format('DD/MM/YYYY HH:mm')}${isOverdue ? ` (${t('lead.followUp.overdue')})` : isSoon ? ` (${t('lead.followUp.upcoming')})` : ''}`}
                    >
                      <Tag
                        color={isOverdue ? 'error' : isSoon ? 'warning' : 'geekblue'}
                        icon={<ClockCircleOutlined />}
                        style={{ margin: 0, fontSize: 11, borderRadius: 4, fontWeight: 500 }}
                      >
                        {followUpTime.format('DD/MM HH:mm')}
                      </Tag>
                    </Tooltip>
                  );
                })()}
              </div>
            </div>
          </div>
        ),
      },
      {
        title: t('lead.scoreCol'),
        key: 'leadScore',
        width: 85,
        align: 'center',
        sorter: (a: Lead, b: Lead) => (a.leadScore ?? 0) - (b.leadScore ?? 0),
        render: (_, record: Lead) => {
          const tier = record.leadScoreTier || 'COLD';
          const score = record.leadScore ?? 0;
          const color = tier === 'HOT' ? 'red' : tier === 'WARM' ? 'orange' : 'default';
          return (
            <Tooltip title={`Điểm tiềm năng: ${score}/100 (bấm xem chi tiết để AI phân tích)`}>
              <Tag
                color={color}
                style={{ fontWeight: 600, borderRadius: 6, margin: 0, cursor: 'pointer' }}
                onClick={() => handleOpenDetail(record)}
              >
                {score}đ
              </Tag>
            </Tooltip>
          );
        },
      },
      {
        title: t('lead.courseInterest'),
        dataIndex: 'courseId',
        width: 160,
        render: (courseId?: number) => {
          if (!courseId) {
            return (
              <Text type="secondary" style={{ fontSize: 13 }}>
                —
              </Text>
            );
          }
          const matched = courses.find((c) => c.id === courseId);
          return (
            <Tooltip title={matched ? `${matched.title} (${matched.code})` : `Khóa học #${courseId}`}>
              <Tag
                icon={<BookOutlined />}
                color="processing"
                style={{
                  borderRadius: 6,
                  fontWeight: 500,
                  padding: '2px 8px',
                  maxWidth: 180,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  cursor: 'default',
                }}
              >
                {matched ? getCleanCourseName(matched.title) : `Khóa #${courseId}`}
              </Tag>
            </Tooltip>
          );
        },
      },
      {
        title: t('lead.consultant'),
        key: 'consultant',
        width: 150,
        render: (_, record: Lead) => {
          if (record.assignedConsultantId) {
            const matched = consultants.find((c) => c.id === record.assignedConsultantId);
            const consultantName =
              record.assignedConsultantName || matched?.name || `Tư vấn viên #${record.assignedConsultantId}`;
            const consultantEmail = record.assignedConsultantEmail || matched?.email;
            return (
              <Tooltip title={consultantEmail ? `${consultantName} (${consultantEmail})` : consultantName}>
                <Tag
                  color="blue"
                  icon={<UserOutlined />}
                  style={{ borderRadius: 12, padding: '2px 10px', fontWeight: 500 }}
                >
                  {consultantName}
                </Tag>
              </Tooltip>
            );
          }
          const isBuyNow = record.sourceName?.includes('Mua ngay') || record.note?.toLowerCase().includes('mua');
          if (isBuyNow && record.hasEnrollment) {
            return (
              <Tooltip title="Khách tự mua online & thanh toán thành công, hệ thống đã tự động kích hoạt. Không cần phân công TVV.">
                <Tag
                  color="default"
                  style={{
                    borderRadius: 12,
                    padding: '2px 10px',
                    fontWeight: 500,
                    color: '#64748b',
                    background: '#f1f5f9',
                    borderColor: '#cbd5e1',
                  }}
                >
                  ⚡ Hệ thống tự động
                </Tag>
              </Tooltip>
            );
          }
          if (isBuyNow && record.hasPaidInvoice) {
            return <Tag color="processing">Đã thanh toán · Đang ghi danh</Tag>;
          }
          return (
            <Tag
              color="warning"
              style={{
                borderRadius: 12,
                padding: '2px 10px',
                fontWeight: 500,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <span className="pulse-dot-amber" />
              {t('lead.unassigned')}
            </Tag>
          );
        },
      },
      {
        title: t('common.status'),
        dataIndex: 'status',
        width: 105,
        render: (status: LeadStatus, record: Lead) => {
          const isBuyNow = record.sourceName?.includes('Mua ngay') || record.note?.toLowerCase().includes('mua');
          if (isBuyNow && record.hasEnrollment) {
            return (
              <Tooltip title="Khách tự mua online & thanh toán thành công. Đã tự động tạo học viên và ghi danh, không cần tư vấn.">
                <Tag color="success" style={{ borderRadius: 12, fontWeight: 600, padding: '2px 10px' }}>
                  Đã hoàn tất
                </Tag>
              </Tooltip>
            );
          }
          if (isBuyNow && record.hasPaidInvoice) {
            return <Tag color="processing" style={{ borderRadius: 12 }}>Đang ghi danh</Tag>;
          }
          return <StatusTag status={status} />;
        },
      },
      {
        title: t('lead.converted'),
        dataIndex: 'studentId',
        width: 135,
        render: (_studentId: number | undefined, record: Lead) =>
          record.studentId ? (
            <Tag
              color="cyan"
              icon={<CheckCircleOutlined />}
              style={{ borderRadius: 12, fontWeight: 600, padding: '2px 10px' }}
            >
              Học viên #{record.studentId}
            </Tag>
          ) : record.matchedStudentId ? (
            <Tooltip title="Thông tin liên hệ khớp hồ sơ học viên; lead chưa được liên kết với hồ sơ này.">
              <Tag color="gold" style={{ borderRadius: 12, fontWeight: 600, padding: '2px 10px' }}>
                Khớp hồ sơ #{record.matchedStudentId}
              </Tag>
            </Tooltip>
          ) : (
            <span
              style={{
                fontSize: 12,
                color: '#94a3b8',
                padding: '2px 8px',
                background: '#f8fafc',
                borderRadius: 10,
                border: '1px dashed #cbd5e1',
              }}
            >
              {t('lead.notConverted')}
            </span>
          ),
      },
      {
        title: t('common.createdAt'),
        dataIndex: 'createdAt',
        width: 105,
        render: (date: string) => <DateDisplay value={date} format="short" />,
      },
      {
        title: t('common.actions'),
        key: 'actions',
        fixed: 'right',
        width: 150,
        render: (_, record: Lead) => {
          const invoiceCourse = record.courseId
            ? courses.find((c) => c.id === record.courseId)
            : undefined;
          const invoiceDisabledReason = record.hasOpenInvoice
              ? t('lead.invoiceReasonHasInvoice')
              : record.status !== 'CONSULTED'
                ? t('lead.invoiceReasonNotConsulted')
                : record.latestInteractionResult !== 'INTERESTED'
                  ? t('lead.invoiceReasonNotInterested')
                : !invoiceCourse
                  ? t('lead.invoiceReasonNoCourse')
                  : invoiceCourse.courseType !== 'OFFLINE'
                    ? t('lead.invoiceReasonOnline')
                    : invoiceCourse.isFree || !invoiceCourse.price || invoiceCourse.price <= 0
                      ? t('lead.invoiceReasonNoPrice')
                      : undefined;

          return (
          <Space size={4}>
            <Tooltip title={t('lead.tooltip.view')}>
              <Button
                type="text"
                shape="circle"
                className="action-btn-circle view"
                icon={<EyeOutlined style={{ color: '#1677ff', fontSize: 15 }} />}
                onClick={() => handleOpenDetail(record)}
              />
            </Tooltip>

            <Tooltip title={t('lead.tooltip.interact')}>
              <Button
                type="text"
                shape="circle"
                className="action-btn-circle interact"
                icon={<CommentOutlined style={{ color: '#fa8c16', fontSize: 15 }} />}
                onClick={() => {
                  setSelectedLead(record);
                  interactionForm.resetFields();
                  setInteractionModalVisible(true);
                }}
              />
            </Tooltip>

            <Tooltip title={invoiceDisabledReason ?? t('lead.tooltip.createInvoice')}>
              <span style={{ display: 'inline-block' }}>
                <Button
                  type="text"
                  shape="circle"
                  className="action-btn-circle"
                  disabled={!!invoiceDisabledReason}
                  icon={
                    <DollarOutlined
                      style={{
                        color: invoiceDisabledReason ? '#bfbfbf' : '#059669',
                        fontSize: 15,
                      }}
                    />
                  }
                  onClick={() => handleOpenInvoice(record)}
                />
              </span>
            </Tooltip>

            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  ...(!record.studentId
                    ? [
                        {
                          key: 'convert',
                          icon: <CheckCircleOutlined style={{ color: '#059669' }} />,
                          label: 'Ghi danh thủ công',
                          onClick: () => {
                            setSelectedLead(record);
                            convertForm.setFieldsValue({ courseId: record.courseId });
                            setConvertModalVisible(true);
                          },
                        },
                      ]
                    : []),
                  {
                    key: 'invoice',
                    icon: <DollarOutlined style={{ color: invoiceDisabledReason ? '#bfbfbf' : '#059669' }} />,
                    label: 'Tạo hóa đơn học phí',
                    disabled: !!invoiceDisabledReason,
                    onClick: () => handleOpenInvoice(record),
                  },
                  {
                    key: 'assign',
                    icon: <UserSwitchOutlined style={{ color: '#722ed1' }} />,
                    label: t('lead.tooltip.assign'),
                    onClick: () => {
                      setSelectedLead(record);
                      assignForm.setFieldsValue({ consultantId: record.assignedConsultantId });
                      setAssignModalVisible(true);
                    },
                  },
                  {
                    key: 'followUp',
                    icon: <ClockCircleOutlined style={{ color: '#2563eb' }} />,
                    label: t('lead.followUp.setBtn'),
                    onClick: () => {
                      setSelectedLead(record);
                      followUpForm.setFieldsValue({
                        nextFollowUpAt: record.nextFollowUpAt ? dayjs(record.nextFollowUpAt) : null,
                      });
                      setFollowUpModalVisible(true);
                    },
                  },
                  {
                    key: 'test',
                    icon: <FormOutlined style={{ color: '#08979c' }} />,
                    label: t('lead.tooltip.test'),
                    onClick: () => {
                      setSelectedLead(record);
                      placementTestForm.resetFields();
                      setPlacementTestModalVisible(true);
                    },
                  },
                  {
                    type: 'divider',
                  },
                  {
                    key: 'close',
                    danger: true,
                    icon: <CloseCircleOutlined />,
                    label: t('lead.tooltip.close'),
                    onClick: () => {
                      Modal.confirm({
                        title: t('lead.popconfirm.closeTitle'),
                        content: t('lead.popconfirm.closeDesc'),
                        okText: t('common.confirm'),
                        cancelText: t('common.cancel'),
                        okButtonProps: { danger: true },
                        onOk: () => handleCloseLead(record.id),
                      });
                    },
                  },
                ],
              }}
            >
              <Button
                type="text"
                shape="circle"
                className="action-btn-circle"
                icon={<MoreOutlined style={{ fontSize: 16, color: '#64748b' }} />}
              />
            </Dropdown>
          </Space>
          );
        },
      },
    ],
    [t, handleOpenDetail, handleOpenInvoice, courses, consultants]
  );

  const hasActiveFilters = Boolean(
    keyword ||
      statusFilter ||
      needContactFilter ||
      courseFilter !== undefined ||
      consultantFilter !== undefined ||
      inQueueFilter !== undefined ||
      invoiceFilter !== undefined
  );

  return (
    <PageContainer>
      <PageHeader
        title={isTvv ? t('lead.myTitle') : t('lead.title')}
        subtitle={
          isTvv
            ? `Danh sách khách hàng tiềm năng được phân công cho tư vấn viên ${user?.fullName || ''}`
            : t('lead.subtitle')
        }
        badge={
          isTvv ? (
            <Tag
              color="cyan"
              style={{
                borderRadius: 12,
                fontWeight: 600,
                fontSize: 12,
                padding: '2px 10px',
                border: 'none',
              }}
            >
              Tư vấn viên: {user?.fullName || user?.email}
            </Tag>
          ) : (
            <Tag
              color="blue"
              style={{
                borderRadius: 12,
                fontWeight: 600,
                fontSize: 12,
                padding: '2px 10px',
                border: 'none',
                background: '#eff6ff',
                color: '#2563eb',
              }}
            >
              CRM & Admissions
            </Tag>
          )
        }
        extra={
          <Space>
            <Button
              icon={<BarChartOutlined />}
              onClick={() => navigate('/admin/leads/statistics')}
              style={{
                borderRadius: 8,
                height: 38,
                fontWeight: 600,
                color: '#1677ff',
                borderColor: '#91caff',
                background: '#e6f4ff',
              }}
            >
              📊 Thống kê & Hiệu suất
            </Button>
            <Button
              icon={<FileExcelOutlined />}
              onClick={() => setImportModalVisible(true)}
              style={{
                borderRadius: 8,
                height: 38,
                fontWeight: 500,
                color: '#15803d',
                borderColor: '#86efac',
                background: '#f0fdf4',
              }}
            >
              Nhập Excel
            </Button>
            <Button
              icon={<ReloadOutlined spin={loading} />}
              onClick={handleRefresh}
              style={{ borderRadius: 8, height: 38, fontWeight: 500 }}
            >
              {t('common.refresh')}
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setCreateModalVisible(true)}
              className="btn-primary-gradient"
              style={{
                borderRadius: 8,
                height: 38,
                fontWeight: 500,
                border: 'none',
              }}
            >
              {t('lead.create')}
            </Button>
          </Space>
        }
      />

      {/* ── KPI Metric Cards ── */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} lg={6}>
          <StatsCard
            title={isTvv ? 'Khách được giao' : t('lead.total')}
            value={stats.total}
            icon={<TeamOutlined />}
            color="#2563eb"
            bgColor="#eff6ff"
            active={!statusFilter && !needContactFilter && inQueueFilter === undefined && !courseFilter && !consultantFilter}
            onClick={() => {
              setStatusFilter(undefined);
              setNeedContactFilter(false);
              setInQueueFilter(undefined);
              setCourseFilter(undefined);
              if (!isTvv) setConsultantFilter(undefined);
              setPage(0);
            }}
            tooltip={isTvv ? 'Xem tất cả khách hàng được giao cho bạn' : 'Nhấn để xem toàn bộ Lead'}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatsCard
            title={isTvv ? 'Khách mới cần tư vấn' : t('lead.new')}
            value={stats.newCount}
            icon={<ClockCircleOutlined />}
            color="#f59e0b"
            bgColor="#fffbeb"
            active={isTvv ? needContactFilter : statusFilter === 'NEW'}
            onClick={() => {
              if (isTvv) {
                setNeedContactFilter((prev) => !prev);
                setStatusFilter(undefined);
              } else {
                setStatusFilter(statusFilter === 'NEW' ? undefined : 'NEW');
              }
              setInQueueFilter(undefined);
              setPage(0);
            }}
            tagText="Cần liên hệ"
            tagColor="warning"
            tooltip={
              isTvv
                ? 'Lọc khách mới chưa tư vấn và khách đang hẹn gọi lại (NEW + IN_PROGRESS)'
                : 'Nhấn để lọc Lead chưa tư vấn'
            }
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatsCard
            title={t('lead.inQueue')}
            value={stats.queueCount}
            icon={<HourglassOutlined />}
            color="#8b5cf6"
            bgColor="#f5f3ff"
            active={inQueueFilter === true}
            onClick={() => {
              setInQueueFilter(inQueueFilter === true ? undefined : true);
              setStatusFilter(undefined);
              setNeedContactFilter(false);
              setPage(0);
            }}
            tagText="Chờ TVV"
            tagColor="purple"
            tooltip="Hàng đợi khách hàng mới chưa được phân công"
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatsCard
            title={isTvv ? 'Đã hoàn tất tư vấn' : t('lead.consulted')}
            value={stats.consultedCount}
            icon={<TrophyOutlined />}
            color="#10b981"
            bgColor="#ecfdf5"
            active={statusFilter === 'CONSULTED'}
            onClick={() => {
              setStatusFilter(statusFilter === 'CONSULTED' ? undefined : 'CONSULTED');
              setNeedContactFilter(false);
              setInQueueFilter(undefined);
              setPage(0);
            }}
            tagText="Đang chốt"
            tagColor="success"
            tooltip={isTvv ? 'Lọc khách hàng bạn đã tư vấn' : 'Nhấn để lọc Lead đã tư vấn'}
          />
        </Col>
      </Row>

      {/* ── Table & Filters ── */}
      <Card
        bordered={false}
        className="!rounded-2xl !border !border-slate-200 !shadow-[0_4px_16px_-2px_rgba(15,23,42,0.04)] !bg-white overflow-hidden"
        bodyStyle={{ padding: 18 }}
      >
        <DataTable
          columns={columns}
          dataSource={filteredData}
          loading={loading}
          total={total}
          page={page}
          pageSize={pageSize}
          onPageChange={(p, ps) => {
            setPage(p);
            setPageSize(ps);
          }}
          onSearch={handleKeywordChange}
          searchValue={keyword}
          searchPlaceholder={t('lead.filter.searchPlaceholder')}
          extra={
            <Space wrap size={10}>
              <Select
                placeholder={t('lead.filter.demandType')}
                allowClear
                style={{ width: 220, height: 38 }}
                value={demandFilter}
                onChange={(val) => {
                  setDemandFilter(val);
                  setPage(0);
                }}
                options={[
                  { value: 'BUY_NOW_PENDING', label: t('lead.filter.buyNowPending') },
                  { value: 'BUY_NOW_PAID', label: t('lead.filter.buyNowPaid') },
                  { value: 'CONSULTATION', label: t('lead.filter.consultation') },
                ]}
              />

              <Select
                showSearch
                allowClear
                placeholder={t('lead.filter.course')}
                style={{ width: 220, height: 38 }}
                value={courseFilter}
                onChange={handleCourseChange}
                optionFilterProp="label"
                options={courseFilterOptions}
              />

              <Select
                placeholder={t('lead.filter.status')}
                allowClear
                style={{ width: 170, height: 38 }}
                value={statusFilter}
                onChange={handleStatusChange}
              >
                <Option value="NEW">
                  <Badge status="processing" text={t('status.NEW')} />
                </Option>
                <Option value="CONSULTED">
                  <Badge status="success" text={t('status.CONSULTED')} />
                </Option>
              </Select>

              {!isTvv ? (
                <Select
                  placeholder="Tư vấn viên"
                  allowClear
                  showSearch
                  filterOption={(input, option) =>
                    String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                  }
                  style={{ width: 220, height: 38 }}
                  value={consultantFilter}
                  onChange={handleConsultantChange}
                  options={consultants.map((c) => ({
                    value: c.id,
                    label: c.email ? `${c.name} (${c.email})` : c.name,
                  }))}
                />
              ) : (
                <Tag
                  color="processing"
                  style={{
                    height: 38,
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0 12px',
                    fontSize: 13,
                    borderRadius: 8,
                    margin: 0,
                  }}
                >
                  <UserOutlined style={{ marginRight: 6 }} />
                  Phụ trách: <strong>{user?.fullName || 'Tôi'}</strong>
                </Tag>
              )}

              <Select
                placeholder={t('lead.filter.queue')}
                allowClear
                style={{ width: 180, height: 38 }}
                value={inQueueFilter}
                onChange={handleQueueChange}
              >
                <Option value={true}>
                  <Badge status="warning" text={t('lead.filter.inQueue')} />
                </Option>
                <Option value={false}>
                  <Badge status="default" text={t('lead.filter.assigned')} />
                </Option>
              </Select>

              <Select
                placeholder={t('lead.filter.invoice')}
                allowClear
                style={{ width: 190, height: 38 }}
                value={invoiceFilter}
                onChange={handleInvoiceFilterChange}
              >
                <Option value={false}>
                  <Badge status="default" text={t('lead.filter.invoiceNotCreated')} />
                </Option>
                <Option value={true}>
                  <Badge status="success" text={t('lead.filter.invoiceCreated')} />
                </Option>
              </Select>

              {hasActiveFilters && (
                <Button
                  icon={<ClearOutlined />}
                  onClick={handleResetFilters}
                  style={{ borderRadius: 8, height: 38 }}
                >
                  {t('common.clearFilter')}
                </Button>
              )}
            </Space>
          }
        />
      </Card>

      {/* ── Modal Tiếp nhận Lead ── */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: '#eff6ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TeamOutlined style={{ color: '#2563eb', fontSize: 18 }} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                {t('lead.modal.createTitle')}
              </div>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                Nhập thông tin khách hàng tiềm năng mới vào hệ thống
              </div>
            </div>
          </div>
        }
        open={createModalVisible}
        onCancel={() => setCreateModalVisible(false)}
        onOk={() => createForm.submit()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-primary-gradient', style: { borderRadius: 8, height: 38 } }}
        cancelButtonProps={{ style: { borderRadius: 8, height: 38 } }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 20px' }} />
        <Form form={createForm} layout="vertical" onFinish={handleCreateLead}>
          <Form.Item
            name="fullName"
            label={t('lead.modal.fullName')}
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input
              prefix={<UserOutlined style={{ color: '#94a3b8' }} />}
              placeholder="Nguyễn Văn A"
              style={{ height: 38, borderRadius: 8 }}
            />
          </Form.Item>
          <Form.Item
            name="phone"
            label={t('lead.modal.phone')}
            rules={[{ required: true, message: 'Vui lòng nhập số điện thoại' }]}
          >
            <Input
              prefix={<PhoneOutlined style={{ color: '#94a3b8' }} />}
              placeholder="0901234567"
              style={{ height: 38, borderRadius: 8 }}
            />
          </Form.Item>
          <Form.Item
            name="email"
            label={t('lead.modal.email')}
            rules={[{ type: 'email', message: 'Email không hợp lệ' }]}
          >
            <Input
              prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
              placeholder="khachhang@example.com"
              style={{ height: 38, borderRadius: 8 }}
            />
          </Form.Item>
          <Form.Item name="courseId" label={t('lead.modal.courseId')}>
            <Select
              allowClear
              showSearch
              filterOption={(input, option) =>
                String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              placeholder="Chọn khóa học quan tâm..."
              options={courses.map((c) => ({
                value: c.id,
                label: `${c.title} (${c.code})`,
              }))}
              style={{ width: '100%', height: 38 }}
            />
          </Form.Item>
          <Form.Item name="assignedConsultantId" label={t('lead.modal.consultantId')}>
            <Select
              allowClear
              showSearch
              filterOption={(input, option) =>
                String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              placeholder="Bỏ trống nếu đưa vào Hàng đợi (Queue)"
              options={consultants.map((c) => ({
                value: c.id,
                label: c.email ? `${c.name} (${c.email})` : c.name,
              }))}
              style={{ width: '100%', height: 38 }}
            />
          </Form.Item>
          <Form.Item name="note" label={t('lead.modal.notes')}>
            <TextArea
              rows={3}
              placeholder="Nhu cầu học tiếng Anh, lịch rảnh buổi tối, mục tiêu thi chứng chỉ..."
              style={{ borderRadius: 8 }}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Phân công TVV ── */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: '#f5f3ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <UserSwitchOutlined style={{ color: '#7c3aed', fontSize: 18 }} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                {t('lead.modal.assignTitle')} #{selectedLead?.id}
              </div>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                Chỉ định chuyên viên tuyển sinh phụ trách tư vấn khách hàng
              </div>
            </div>
          </div>
        }
        open={assignModalVisible}
        onCancel={() => setAssignModalVisible(false)}
        onOk={() => assignForm.submit()}
        okText={t('common.confirm')}
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-primary-gradient', style: { borderRadius: 8, height: 38 } }}
        cancelButtonProps={{ style: { borderRadius: 8, height: 38 } }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 20px' }} />
        <Form form={assignForm} layout="vertical" onFinish={handleAssignConsultant}>
          <Form.Item
            name="consultantId"
            label={t('lead.consultant')}
            rules={[{ required: true, message: 'Vui lòng chọn tư vấn viên' }]}
          >
            <Select
              showSearch
              filterOption={(input, option) =>
                String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              placeholder="Chọn tư vấn viên phụ trách..."
              options={consultants.map((c) => ({
                value: c.id,
                label: c.email ? `${c.name} (${c.email})` : c.name,
              }))}
              style={{ width: '100%', height: 38 }}
            />
          </Form.Item>
          <Form.Item name="reason" label={t('lead.modal.assignReason')}>
            <Input
              placeholder="Phân công theo lượt, TVV cũ nghỉ phép..."
              style={{ height: 38, borderRadius: 8 }}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Ghi nhận tương tác ── */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: '#fffbeb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CommentOutlined style={{ color: '#d97706', fontSize: 18 }} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                {t('lead.modal.interactTitle')}: {selectedLead?.fullName}
              </div>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                Ghi nhận chi tiết kết quả cuộc gọi, tin nhắn hoặc gặp mặt
              </div>
            </div>
          </div>
        }
        open={interactionModalVisible}
        onCancel={() => setInteractionModalVisible(false)}
        onOk={() => interactionForm.submit()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-primary-gradient', style: { borderRadius: 8, height: 38 } }}
        cancelButtonProps={{ style: { borderRadius: 8, height: 38 } }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 20px' }} />
        <Form form={interactionForm} layout="vertical" onFinish={handleLogInteraction}>
          <Form.Item
            name="interactionType"
            label={t('lead.modal.channel')}
            initialValue="CALL"
            rules={[{ required: true }]}
          >
            <Select style={{ height: 38 }}>
              <Option value="CALL">
                <Space>
                  <PhoneOutlined style={{ color: '#1677ff' }} />
                  Gọi điện thoại (CALL)
                </Space>
              </Option>
              <Option value="MEETING">
                <Space>
                  <TeamOutlined style={{ color: '#52c41a' }} />
                  Gặp trực tiếp tại trung tâm (MEETING)
                </Space>
              </Option>
              <Option value="CHAT">
                <Space>
                  <MessageOutlined style={{ color: '#722ed1' }} />
                  Nhắn tin / Zalo / Messenger (CHAT)
                </Space>
              </Option>
              <Option value="EMAIL">
                <Space>
                  <MailOutlined style={{ color: '#fa8c16' }} />
                  Gửi Email tư vấn (EMAIL)
                </Space>
              </Option>
              <Option value="OTHER">Kênh khác</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="result"
            label={t('lead.modal.result')}
            initialValue="INTERESTED"
            rules={[{ required: true }]}
          >
            <Select style={{ height: 38 }}>
              <Option value="INTERESTED">
                <Tag color="green">Quan tâm (INTERESTED)</Tag>
              </Option>
              <Option value="CONSIDERING">
                <Tag color="orange">Cần suy nghĩ thêm (CONSIDERING)</Tag>
              </Option>
              <Option value="REJECTED">
                <Tag color="red">Từ chối (REJECTED)</Tag>
              </Option>
              <Option value="CANNOT_CONTACT">
                <Tag color="default">Không liên lạc được (CANNOT_CONTACT)</Tag>
              </Option>
            </Select>
          </Form.Item>

          {interactionResult === 'REJECTED' && (
            <Form.Item
              name="rejectReason"
              label={t('lead.modal.rejectReason')}
              rules={[{ required: true, message: 'Bắt buộc chọn lý do từ chối' }]}
            >
              <Select placeholder="Chọn lý do chuẩn hóa" style={{ height: 38 }}>
                <Option value="TUITION_HIGH">Học phí cao hơn ngân sách</Option>
                <Option value="SCHEDULE_MISMATCH">Không phù hợp lịch học</Option>
                <Option value="CHOSE_ANOTHER_CENTER">Đã chọn trung tâm khác</Option>
                <Option value="UNREACHABLE">Gọi nhiều lần không nghe máy</Option>
                <Option value="OTHER">Lý do khác (ghi rõ ở ghi chú)</Option>
              </Select>
            </Form.Item>
          )}

          <Form.Item name="notes" label={t('lead.modal.notes')}>
            <TextArea
              rows={3}
              placeholder="Khách hàng quan tâm khóa học nào, băn khoăn gì, hẹn lịch kiểm tra..."
              style={{ borderRadius: 8 }}
            />
          </Form.Item>

          <Form.Item
            name="nextFollowUpAt"
            label={
              <Space size={6}>
                <ClockCircleOutlined style={{ color: '#2563eb' }} />
                <span>{t('lead.followUp.label')}</span>
              </Space>
            }
            extra={
              <Space size={6} style={{ marginTop: 6 }} wrap>
                <Button
                  size="small"
                  onClick={() => interactionForm.setFieldValue('nextFollowUpAt', dayjs().add(1, 'hour'))}
                >
                  {t('lead.followUp.quick1h')}
                </Button>
                <Button
                  size="small"
                  onClick={() =>
                    interactionForm.setFieldValue(
                      'nextFollowUpAt',
                      dayjs().add(1, 'day').hour(9).minute(0).second(0)
                    )
                  }
                >
                  {t('lead.followUp.quickTomorrow')}
                </Button>
                <Button
                  size="small"
                  onClick={() =>
                    interactionForm.setFieldValue(
                      'nextFollowUpAt',
                      dayjs().add(2, 'day').hour(9).minute(0).second(0)
                    )
                  }
                >
                  {t('lead.followUp.quick2Days')}
                </Button>
              </Space>
            }
          >
            <DatePicker
              showTime={{ format: 'HH:mm' }}
              format="DD/MM/YYYY HH:mm"
              placeholder={t('lead.followUp.placeholder')}
              style={{ width: '100%', height: 38, borderRadius: 8 }}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Đánh giá đầu vào ── */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: '#f0fdf4',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FormOutlined style={{ color: '#059669', fontSize: 18 }} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                {t('lead.modal.testTitle')} - Lead: {selectedLead?.fullName}
              </div>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                Ghi nhận điểm số và trình độ khuyến nghị sau kiểm tra đầu vào
              </div>
            </div>
          </div>
        }
        open={placementTestModalVisible}
        onCancel={() => setPlacementTestModalVisible(false)}
        onOk={() => placementTestForm.submit()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-primary-gradient', style: { borderRadius: 8, height: 38 } }}
        cancelButtonProps={{ style: { borderRadius: 8, height: 38 } }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 20px' }} />
        <Form form={placementTestForm} layout="vertical" onFinish={handleRecordPlacementTest}>
          <Form.Item
            name="testStatus"
            label={t('lead.modal.testStatus')}
            initialValue="COMPLETED"
            rules={[{ required: true }]}
          >
            <Select style={{ height: 38 }}>
              <Option value="COMPLETED">
                <Tag color="green">Đã hoàn thành bài test</Tag>
              </Option>
              <Option value="SCHEDULED">
                <Tag color="blue">Đã lên lịch hẹn test</Tag>
              </Option>
              <Option value="REFUSED">
                <Tag color="red">Khách từ chối làm bài</Tag>
              </Option>
              <Option value="NOT_ATTENDED">
                <Tag color="orange">Vắng mặt không đến</Tag>
              </Option>
            </Select>
          </Form.Item>

          {testStatus === 'COMPLETED' && (
            <>
              <Form.Item
                name="testScore"
                label={t('lead.modal.testScore')}
                rules={[{ required: true, message: 'Vui lòng nhập điểm số' }]}
              >
                <InputNumber
                  min={0}
                  max={100}
                  style={{ width: '100%', height: 38, borderRadius: 8 }}
                  placeholder="Thang điểm 10 hoặc 100"
                />
              </Form.Item>
              <Form.Item name="recommendedLevel" label={t('lead.modal.testLevel')}>
                <Input
                  placeholder="VD: B1, Intermediate, N3, IELTS 5.5..."
                  style={{ height: 38, borderRadius: 8 }}
                />
              </Form.Item>
            </>
          )}

          <Form.Item name="notes" label={t('lead.modal.notes')}>
            <TextArea
              rows={2}
              placeholder="Kỹ năng nghe tốt, cần củng cố ngữ pháp..."
              style={{ borderRadius: 8 }}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Ghi danh & Lập hồ sơ Học viên (Sau khi thanh toán học phí) ── */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: '#ecfdf5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CheckCircleOutlined style={{ color: '#059669', fontSize: 18 }} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                {t('lead.modal.convertTitle')}
              </div>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                {selectedLead?.fullName} • {selectedLead?.phone || selectedLead?.email}
              </div>
            </div>
          </div>
        }
        open={convertModalVisible}
        onCancel={() => {
          setConvertModalVisible(false);
          convertForm.resetFields();
        }}
        onOk={() => convertForm.submit()}
        okText="Xác nhận ghi danh"
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-success-gradient', style: { borderRadius: 8, height: 38, border: 'none' } }}
        cancelButtonProps={{ style: { borderRadius: 8, height: 38 } }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 16px' }} />
        <Alert
          message={t('lead.modal.convertAlert')}
          description={t('lead.modal.convertAlertDesc')}
          type="success"
          showIcon
          style={{ marginBottom: 16, borderRadius: 8 }}
        />

        <Form form={convertForm} layout="vertical" onFinish={handleConvertToStudent}>
          <Form.Item
            name="courseId"
            label="Khóa học đăng ký chính thức"
            rules={[{ required: true, message: 'Vui lòng chọn khóa học đăng ký' }]}
          >
            <Select
              showSearch
              placeholder="Chọn khóa học ghi danh"
              style={{ width: '100%', height: 38 }}
              optionFilterProp="label"
              options={courses.map((c) => ({
                value: c.id,
                label: `${c.title} (${c.code})`,
              }))}
            />
          </Form.Item>

          <Form.Item name="note" label={t('lead.modal.depositNote')}>
            <TextArea
              rows={2}
              placeholder="Đã xác nhận thanh toán học phí thành công qua chuyển khoản..."
              style={{ borderRadius: 8 }}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Tạo hóa đơn học phí từ Lead ── */}
      <CreateInvoiceFromLeadModal
        open={invoiceModalVisible}
        lead={invoiceLead}
        course={
          invoiceLead?.courseId
            ? courses.find((c) => c.id === invoiceLead.courseId) ?? null
            : null
        }
        onCancel={() => {
          setInvoiceModalVisible(false);
          setInvoiceLead(null);
        }}
        onCreated={() => {
          fetchData();
          fetchStats();
        }}
      />

      {/* ── Drawer Chi tiết Lead & Lịch sử tương tác ── */}
      <Drawer
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <UserAvatar name={selectedLead?.fullName} size={42} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  color: '#0f172a',
                  letterSpacing: '-0.01em',
                  lineHeight: 1.3,
                  wordBreak: 'break-word',
                }}
              >
                {selectedLead?.fullName}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                  marginTop: 4,
                }}
              >
                <Tag
                  color="blue"
                  style={{
                    fontFamily: 'monospace',
                    fontWeight: 600,
                    fontSize: 12,
                    borderRadius: 4,
                    margin: 0,
                  }}
                >
                  #{selectedLead?.id}
                </Tag>
                <StatusTag status={selectedLead?.status || 'NEW'} />
                {selectedLead?.leadScoreTier && (
                  <Tag
                    color={
                      selectedLead.leadScoreTier === 'HOT'
                        ? 'red'
                        : selectedLead.leadScoreTier === 'WARM'
                          ? 'orange'
                          : 'default'
                    }
                    style={{ fontWeight: 600, borderRadius: 4, margin: 0 }}
                  >
                    {selectedLead.leadScoreTier === 'HOT'
                      ? '🔥 Nóng'
                      : selectedLead.leadScoreTier === 'WARM'
                        ? '☀️ Ấm'
                        : '❄️ Lạnh'}{' '}
                    ({selectedLead.leadScore ?? 0}đ)
                  </Tag>
                )}
              </div>
            </div>
          </div>
        }
        placement="right"
        width="min(780px, 100vw)"
        styles={{
          header: {
            alignItems: 'flex-start',
            gap: 12,
          },
        }}
        open={detailDrawerVisible}
        onClose={() => setDetailDrawerVisible(false)}
        extra={
          <Space wrap size={[6, 6]} style={{ justifyContent: 'flex-end' }}>
            <Button
              size="small"
              icon={<CommentOutlined />}
              onClick={() => {
                interactionForm.resetFields();
                setInteractionModalVisible(true);
              }}
              style={{ borderRadius: 8 }}
            >
              {t('lead.interactBtn')}
            </Button>
            <Button
              size="small"
              icon={<FormOutlined />}
              onClick={() => {
                placementTestForm.resetFields();
                setPlacementTestModalVisible(true);
              }}
              style={{ borderRadius: 8 }}
            >
              {t('lead.testBtn')}
            </Button>
            {leadDetail && !leadDetail.studentId ? (
              <Button
                size="small"
                type="primary"
                icon={<CheckCircleOutlined />}
                className="btn-success-gradient"
                onClick={() => {
                  convertForm.setFieldsValue({ courseId: leadDetail.courseId });
                  setConvertModalVisible(true);
                }}
                style={{ borderRadius: 8, border: 'none' }}
              >
                {t('lead.convertBtn')}
              </Button>
            ) : (
              leadDetail?.studentId && (
                <Tag
                  color="cyan"
                  icon={<CheckCircleOutlined />}
                  style={{ borderRadius: 8, padding: '2px 8px', fontWeight: 600, margin: 0 }}
                >
                  Học viên #{leadDetail.studentId}
                </Tag>
              )
            )}
          </Space>
        }
      >
        {detailLoading || !leadDetail ? (
          <div style={{ padding: 40, textAlign: 'center' }}>
            <ReloadOutlined spin style={{ fontSize: 24, color: '#1677ff' }} />
            <p style={{ marginTop: 12, color: '#64748b' }}>{t('common.loading')}</p>
          </div>
        ) : (
          <Tabs
            defaultActiveKey="info"
            items={[
              {
                key: 'info',
                label: (
                  <span>
                    <UserOutlined /> {t('lead.tabProfile')}
                  </span>
                ),
                children: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {/* TRỢ LÝ AI TƯ VẤN (SCORING, TÓM TẮT, KỊCH BẢN & GỢI Ý KHÓA HỌC) */}
                    <Card
                      size="small"
                      style={{
                        borderRadius: 10,
                        border: '1px solid #bfdbfe',
                        background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
                      }}
                      title={
                        <Space>
                          <RobotOutlined style={{ color: '#2563eb' }} />
                          <span style={{ fontWeight: 600, color: '#1e3a8a' }}>
                            {t('lead.ai.title')}
                          </span>
                        </Space>
                      }
                      extra={
                        <Button
                          size="small"
                          type="primary"
                          icon={<RobotOutlined />}
                          loading={aiInsightsLoading}
                          onClick={() => handleFetchAIInsights(leadDetail.id)}
                        >
                          {aiInsights ? t('lead.ai.reanalyze') : t('lead.ai.analyze')}
                        </Button>
                      }
                    >
                      {aiInsights ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <Tag
                              color={
                                aiInsights.leadScoreTier === 'HOT'
                                  ? 'red'
                                  : aiInsights.leadScoreTier === 'WARM'
                                    ? 'orange'
                                    : 'default'
                              }
                              style={{ fontWeight: 600 }}
                            >
                              Tiềm năng: {aiInsights.leadScoreTierLabel} ({aiInsights.leadScore}/100)
                            </Tag>
                            <Tag color={aiInsights.aiGenerated ? 'geekblue' : 'default'}>
                              {aiInsights.aiGenerated ? 'Gemini AI' : 'Rule-based'}
                            </Tag>
                          </div>

                          <div>
                            <Text strong style={{ fontSize: 12, color: '#475569' }}>
                              Tóm tắt tình trạng:
                            </Text>
                            <div style={{ fontSize: 13, color: '#0f172a', marginTop: 2 }}>
                              {aiInsights.summary}
                            </div>
                          </div>

                          <div
                            style={{
                              background: '#ffffff',
                              border: '1px solid #dbeafe',
                              borderRadius: 8,
                              padding: '8px 12px',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Text strong style={{ fontSize: 12, color: '#1d4ed8' }}>
                                Gợi ý câu mở đầu & lập luận (Next-Best-Action):
                              </Text>
                              <Button
                                type="link"
                                size="small"
                                icon={<CopyOutlined />}
                                onClick={() => {
                                  navigator.clipboard.writeText(aiInsights.nextBestAction);
                                  toast.success('Đã sao chép kịch bản gọi lại');
                                }}
                              >
                                Copy
                              </Button>
                            </div>
                            <div style={{ fontSize: 13, color: '#1e293b', marginTop: 2 }}>
                              {aiInsights.nextBestAction}
                            </div>
                          </div>

                          {aiInsights.recommendedCourses?.length > 0 && (
                            <div>
                              <Text strong style={{ fontSize: 12, color: '#475569' }}>
                                Khóa học đề xuất:
                              </Text>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                                {aiInsights.recommendedCourses.map((c) => (
                                  <div
                                    key={c.courseId}
                                    style={{
                                      background: '#ffffff',
                                      border: '1px solid #e2e8f0',
                                      borderRadius: 6,
                                      padding: '6px 10px',
                                      fontSize: 12,
                                    }}
                                  >
                                    <Text strong style={{ color: '#0f172a' }}>
                                      {c.courseTitle}
                                    </Text>{' '}
                                    {c.courseCode && <Tag>{c.courseCode}</Tag>}
                                    <div style={{ color: '#475569', marginTop: 2 }}>{c.reason}</div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <Text type="secondary" style={{ fontSize: 13 }}>
                          {t('lead.ai.emptyHint')}
                        </Text>
                      )}
                    </Card>

                    {(() => {
                      const isBuyNow = leadDetail.sourceName?.includes('Mua ngay') || leadDetail.note?.toLowerCase().includes('mua');
                      if (isBuyNow) {
                        if (leadDetail.hasEnrollment) {
                          return (
                            <Alert
                              type="success"
                              showIcon
                              message="Đơn MUA NGAY đã hoàn tất tự động"
                              description="Khách hàng đã tự thanh toán thành công qua cổng thanh toán trực tuyến. Hệ thống đã tự động cấp Mã học viên và gửi email kích hoạt tài khoản. Tư vấn viên KHÔNG CẦN gọi tư vấn."
                              style={{ borderRadius: 8 }}
                            />
                          );
                        } else {
                          if (leadDetail.hasPaidInvoice) {
                            return (
                              <Alert
                                type="info"
                                showIcon
                                message="Đã thanh toán, đang hoàn tất ghi danh"
                                description="Hệ thống đã nhận thanh toán và đang xử lý hồ sơ ghi danh. Trạng thái sẽ cập nhật khi hoàn tất."
                                style={{ borderRadius: 8 }}
                              />
                            );
                          }
                          return (
                            <Alert
                              type="warning"
                              showIcon
                              message="Đơn MUA NGAY gặp trục trặc / Chưa hoàn tất thanh toán"
                              description={`Khách hàng đã đặt mua khóa học nhưng chưa thanh toán thành công (hoặc hủy giao dịch VNPAY). Tư vấn viên hãy liên hệ ngay SĐT ${leadDetail.phone || 'chưa có'} để hỗ trợ khách hoàn tất thanh toán!`}
                              style={{ borderRadius: 8 }}
                            />
                          );
                        }
                      }
                      return (
                        <Alert
                          type="info"
                          showIcon
                          message="Yêu cầu Đăng ký tư vấn khóa học"
                          description="Khách hàng đăng ký để lại thông tin quan tâm khóa học. Tư vấn viên liên hệ trao đổi lộ trình và xếp lớp."
                          style={{ borderRadius: 8 }}
                        />
                      );
                    })()}

                    <Card
                      size="small"
                      title={t('lead.drawer.contactInfo')}
                      bordered={false}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #f1f5f9',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
                        borderRadius: 10,
                      }}
                    >
                      <Descriptions column={{ xs: 1, sm: 2 }} size="small">
                        <Descriptions.Item label={<Space><UserOutlined /> {t('lead.customer')}</Space>}>
                          <strong>{leadDetail.fullName}</strong>
                        </Descriptions.Item>
                        <Descriptions.Item label={<Space><PhoneOutlined /> {t('lead.phone')}</Space>}>
                          {leadDetail.phone ? (
                            <a href={`tel:${leadDetail.phone}`} style={{ color: '#1677ff', fontWeight: 500 }}>
                              {leadDetail.phone}
                            </a>
                          ) : (
                            '—'
                          )}
                        </Descriptions.Item>
                        <Descriptions.Item label={<Space><MailOutlined /> {t('lead.email')}</Space>}>
                          {leadDetail.email ? (
                            <a href={`mailto:${leadDetail.email}`} style={{ color: '#1677ff' }}>
                              {leadDetail.email}
                            </a>
                          ) : (
                            '—'
                          )}
                        </Descriptions.Item>
                        <Descriptions.Item label={<Space><ClockCircleOutlined /> {t('common.status')}</Space>}>
                          <StatusTag status={leadDetail.status} />
                        </Descriptions.Item>
                      </Descriptions>
                    </Card>

                    <Card
                      size="small"
                      title={t('lead.drawer.needAndAssignment')}
                      bordered={false}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #f1f5f9',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
                        borderRadius: 10,
                      }}
                    >
                      <Descriptions column={{ xs: 1, sm: 2 }} size="small">
                        <Descriptions.Item
                          span={2}
                          label={<Space><BookOutlined /> {t('lead.courseInterest')}</Space>}
                        >
                          {leadDetail.courseId ? (
                            (() => {
                              const matchedCourse = courses.find((c) => c.id === leadDetail.courseId);
                              return (
                                <Tag
                                  color="processing"
                                  style={{
                                    whiteSpace: 'normal',
                                    wordBreak: 'break-word',
                                    maxWidth: '100%',
                                    margin: 0,
                                  }}
                                >
                                  {matchedCourse ? `${matchedCourse.title} (${matchedCourse.code})` : `Khóa #${leadDetail.courseId}`}
                                </Tag>
                              );
                            })()
                          ) : (
                            'Chưa xác định'
                          )}
                        </Descriptions.Item>
                        <Descriptions.Item
                          span={2}
                          label={<Space><UserSwitchOutlined /> {t('lead.consultant')}</Space>}
                        >
                          {leadDetail.assignedConsultantId ? (
                            (() => {
                              const matched = consultants.find((c) => c.id === leadDetail.assignedConsultantId);
                              const consultantName =
                                leadDetail.assignedConsultantName || matched?.name || `Tư vấn viên #${leadDetail.assignedConsultantId}`;
                              const consultantEmail = leadDetail.assignedConsultantEmail || matched?.email;
                              return (
                                <Tag
                                  color="cyan"
                                  style={{
                                    whiteSpace: 'normal',
                                    wordBreak: 'break-word',
                                    maxWidth: '100%',
                                    margin: 0,
                                  }}
                                >
                                  {consultantName} {consultantEmail ? `(${consultantEmail})` : ''}
                                </Tag>
                              );
                            })()
                          ) : (
                            <Tag color="warning" style={{ margin: 0 }}>{t('lead.inQueue')}</Tag>
                          )}
                        </Descriptions.Item>
                        <Descriptions.Item label={<Space><CheckCircleOutlined /> {t('lead.converted')}</Space>}>
                          {leadDetail.studentId ? (
                            <Tag color="cyan" style={{ fontWeight: 600 }}>
                              Học viên #{leadDetail.studentId}
                            </Tag>
                          ) : leadDetail.matchedStudentId ? (
                            <Tooltip title="Thông tin liên hệ khớp hồ sơ học viên; lead chưa được liên kết với hồ sơ này.">
                              <Tag color="gold" style={{ fontWeight: 600 }}>
                                Khớp hồ sơ #{leadDetail.matchedStudentId}
                              </Tag>
                            </Tooltip>
                          ) : (
                            <Tag color="default">{t('lead.notConverted')}</Tag>
                          )}
                        </Descriptions.Item>
                        <Descriptions.Item label={<Space><CalendarOutlined /> {t('common.createdAt')}</Space>}>
                          <DateDisplay value={leadDetail.createdAt} format="long" />
                        </Descriptions.Item>
                        <Descriptions.Item
                          span={2}
                          label={<Space><ClockCircleOutlined /> {t('lead.followUp.label')}</Space>}
                        >
                          <Space wrap size={8}>
                            {leadDetail.nextFollowUpAt ? (() => {
                              const followUpTime = dayjs(leadDetail.nextFollowUpAt);
                              const isOverdue = followUpTime.isBefore(dayjs());
                              const isSoon = !isOverdue && followUpTime.diff(dayjs(), 'minute') <= 30;
                              return (
                                <Tag
                                  color={isOverdue ? 'error' : isSoon ? 'warning' : 'geekblue'}
                                  icon={<ClockCircleOutlined />}
                                  style={{ margin: 0, fontWeight: 600 }}
                                >
                                  {followUpTime.format('DD/MM/YYYY HH:mm')}
                                  {isOverdue ? ` · ${t('lead.followUp.overdue')}` : ''}
                                </Tag>
                              );
                            })() : (
                              <Text type="secondary">{t('lead.followUp.none')}</Text>
                            )}
                            <Button
                              size="small"
                              type="link"
                              style={{ padding: 0, height: 'auto' }}
                              onClick={() => {
                                followUpForm.setFieldsValue({
                                  nextFollowUpAt: leadDetail.nextFollowUpAt
                                    ? dayjs(leadDetail.nextFollowUpAt)
                                    : null,
                                });
                                setFollowUpModalVisible(true);
                              }}
                            >
                              {leadDetail.nextFollowUpAt
                                ? t('lead.followUp.changeBtn')
                                : t('lead.followUp.setBtn')}
                            </Button>
                          </Space>
                        </Descriptions.Item>
                      </Descriptions>
                    </Card>

                    {leadDetail.note && (
                      <Card
                        size="small"
                        title={t('lead.modal.notes')}
                        bordered={false}
                        style={{
                          background: '#ffffff',
                          border: '1px solid #f1f5f9',
                          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
                          borderRadius: 10,
                        }}
                      >
                        <div style={{ color: '#334155', fontStyle: 'italic' }}>
                          "{leadDetail.note}"
                        </div>
                      </Card>
                    )}
                  </div>
                ),
              },
              {
                key: 'interactions',
                label: (
                  <span>
                    <CommentOutlined /> {t('lead.tabInteractions')} ({leadDetail.interactions?.length || 0})
                  </span>
                ),
                children: (
                  <div>
                    {(!leadDetail.interactions || leadDetail.interactions.length === 0) ? (
                      <div style={{ textAlign: 'center', padding: '30px 0', color: '#94a3b8' }}>
                        {t('lead.drawer.emptyInteractions')}
                      </div>
                    ) : (
                      <Timeline
                        style={{ marginTop: 12 }}
                        items={leadDetail.interactions.map((it) => ({
                          dot: renderInteractionIcon(it.interactionType),
                          children: (
                            <Card
                              size="small"
                              bordered={false}
                              style={{
                                background: '#ffffff',
                                borderRadius: 10,
                                marginBottom: 12,
                                border: '1px solid #f1f5f9',
                                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Space>
                                  <Tag color="blue" style={{ borderRadius: 4 }}>
                                    {it.interactionType}
                                  </Tag>
                                  <Tag
                                    color={
                                      it.result === 'INTERESTED'
                                        ? 'success'
                                        : it.result === 'REJECTED'
                                        ? 'error'
                                        : 'warning'
                                    }
                                    style={{ borderRadius: 4 }}
                                  >
                                    {it.result}
                                  </Tag>
                                </Space>
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  <DateDisplay value={it.createdAt} format="long" />
                                </Text>
                              </div>

                              {it.rejectReason && (
                                <Alert
                                  message={`Lý do từ chối: ${it.rejectReason}`}
                                  type="error"
                                  showIcon
                                  style={{ marginTop: 8, padding: '4px 8px', fontSize: 12, borderRadius: 6 }}
                                />
                              )}

                              {it.notes && (
                                <div style={{ marginTop: 8, color: '#334155', fontSize: 13 }}>
                                  {it.notes}
                                </div>
                              )}

                              {(() => {
                                const perfC = it.performedBy ? consultants.find((c) => c.id === it.performedBy) : null;
                                return (
                                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 8 }}>
                                    Tư vấn viên: {perfC ? perfC.name : (it.performedBy ? `TVV #${it.performedBy}` : 'Hệ thống')}
                                  </div>
                                );
                              })()}
                            </Card>
                          ),
                        }))}
                      />
                    )}
                  </div>
                ),
              },
              {
                key: 'tests',
                label: (
                  <span>
                    <FormOutlined /> {t('lead.tabTests')} ({leadDetail.placementTests?.length || 0})
                  </span>
                ),
                children: (
                  <div>
                    {(!leadDetail.placementTests || leadDetail.placementTests.length === 0) ? (
                      <div style={{ textAlign: 'center', padding: '30px 0', color: '#94a3b8' }}>
                        {t('lead.drawer.emptyTests')}
                      </div>
                    ) : (
                      <Timeline
                        style={{ marginTop: 12 }}
                        items={leadDetail.placementTests.map((tItem) => ({
                          color: tItem.testStatus === 'COMPLETED' ? 'green' : 'blue',
                          children: (
                            <Card
                              size="small"
                              bordered={false}
                              style={{
                                background: '#ffffff',
                                borderRadius: 10,
                                marginBottom: 12,
                                border: '1px solid #f1f5f9',
                                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Space>
                                  <Tag
                                    color={tItem.testStatus === 'COMPLETED' ? 'green' : 'blue'}
                                    style={{ borderRadius: 4 }}
                                  >
                                    {tItem.testStatus}
                                  </Tag>
                                  {tItem.testScore !== undefined && (
                                    <Tag color="gold" style={{ fontWeight: 700, borderRadius: 4 }}>
                                      {t('lead.modal.testScore')}: {tItem.testScore}
                                    </Tag>
                                  )}
                                  {tItem.recommendedLevel && (
                                    <Tag color="cyan" style={{ borderRadius: 4 }}>
                                      Level: {tItem.recommendedLevel}
                                    </Tag>
                                  )}
                                </Space>
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  <DateDisplay value={tItem.createdAt} format="long" />
                                </Text>
                              </div>
                              {tItem.notes && (
                                <div style={{ marginTop: 8, color: '#334155', fontSize: 13 }}>
                                  {tItem.notes}
                                </div>
                              )}
                            </Card>
                          ),
                        }))}
                      />
                    )}
                  </div>
                ),
              },
              {
                key: 'logs',
                label: (
                  <span>
                    <FileTextOutlined /> {t('lead.tabLogs')}
                  </span>
                ),
                children: (
                  <div style={{ marginTop: 12 }}>
                    <Title level={5} style={{ fontSize: 14 }}>
                      {t('lead.drawer.auditTitle')}
                    </Title>
                    <Timeline
                      items={[
                        ...(leadDetail.statusLogs || []).map((l) => ({
                          color: 'blue',
                          children: (
                            <div>
                              <Space>
                                <Tag>{l.oldStatus || 'NONE'}</Tag>
                                <span>➔</span>
                                <StatusTag status={l.newStatus} />
                              </Space>
                              {l.reason && (
                                <div style={{ marginTop: 4, color: '#64748b' }}>{l.reason}</div>
                              )}
                              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                                <DateDisplay value={l.changedAt} format="long" />
                              </div>
                            </div>
                          ),
                        })),
                        ...(leadDetail.assignmentLogs || []).map((a) => {
                          const oldC = a.oldConsultantId ? consultants.find((c) => c.id === a.oldConsultantId) : null;
                          const newC = a.newConsultantId ? consultants.find((c) => c.id === a.newConsultantId) : null;
                          return {
                            color: 'purple',
                            children: (
                              <div>
                                <Space>
                                  <Tag color="default">
                                    {oldC ? oldC.name : (a.oldConsultantId ? `TVV #${a.oldConsultantId}` : t('lead.inQueue'))}
                                  </Tag>
                                  <span>➔</span>
                                  <Tag color="blue">{newC ? newC.name : `TVV #${a.newConsultantId}`}</Tag>
                                </Space>
                                {a.reason && (
                                  <div style={{ marginTop: 4, color: '#64748b' }}>{a.reason}</div>
                                )}
                                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                                  <DateDisplay value={a.changedAt} format="long" />
                                </div>
                              </div>
                            ),
                          };
                        }),
                      ]}
                    />
                  </div>
                ),
              },
            ]}
          />
        )}
      </Drawer>

      <LeadImportModal
        open={importModalVisible}
        onClose={() => setImportModalVisible(false)}
        onSuccess={() => {
          fetchData();
          fetchStats();
        }}
      />

      {/* ── Modal Đặt lịch hẹn gọi lại (nhắc trước 30 phút) ── */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: '#eff6ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ClockCircleOutlined style={{ color: '#2563eb', fontSize: 18 }} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                {t('lead.followUp.modalTitle')} — {selectedLead?.fullName}
              </div>
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                {t('lead.followUp.modalDesc')}
              </div>
            </div>
          </div>
        }
        open={followUpModalVisible}
        onCancel={() => setFollowUpModalVisible(false)}
        onOk={() => followUpForm.submit()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-primary-gradient', style: { borderRadius: 8, border: 'none' } }}
        cancelButtonProps={{ style: { borderRadius: 8 } }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 20px' }} />
        <Form form={followUpForm} layout="vertical" onFinish={handleSaveFollowUp}>
          <Form.Item
            name="nextFollowUpAt"
            label={t('lead.followUp.label')}
            extra={
              <Space size={6} style={{ marginTop: 8 }} wrap>
                <Button
                  size="small"
                  onClick={() => followUpForm.setFieldValue('nextFollowUpAt', dayjs().add(1, 'hour'))}
                >
                  {t('lead.followUp.quick1h')}
                </Button>
                <Button
                  size="small"
                  onClick={() =>
                    followUpForm.setFieldValue(
                      'nextFollowUpAt',
                      dayjs().add(1, 'day').hour(9).minute(0).second(0)
                    )
                  }
                >
                  {t('lead.followUp.quickTomorrow')}
                </Button>
                <Button
                  size="small"
                  onClick={() =>
                    followUpForm.setFieldValue(
                      'nextFollowUpAt',
                      dayjs().add(2, 'day').hour(9).minute(0).second(0)
                    )
                  }
                >
                  {t('lead.followUp.quick2Days')}
                </Button>
              </Space>
            }
          >
            <DatePicker
              showTime={{ format: 'HH:mm' }}
              format="DD/MM/YYYY HH:mm"
              placeholder={t('lead.followUp.placeholder')}
              style={{ width: '100%', height: 38, borderRadius: 8 }}
            />
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
};

export default LeadListPage;
