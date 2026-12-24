import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  Popconfirm,
  Card,
  Row,
  Col,
  Typography,
  Tooltip,
  Alert,
  Divider,
  Badge,
  Dropdown,
} from 'antd';
import {
  PlusOutlined,
  EyeOutlined,
  ReloadOutlined,
  EditOutlined,
  UsergroupAddOutlined,
  DeleteOutlined,
  UserOutlined,
  CheckCircleOutlined,
  StopOutlined,
  PhoneOutlined,
  MailOutlined,
  CalendarOutlined,
  HomeOutlined,
  ClearOutlined,
  SyncOutlined,
  BookOutlined,
  FileTextOutlined,
  TeamOutlined,
  LinkOutlined,
  LockOutlined,
  UnlockOutlined,
  MoreOutlined,
  WarningOutlined,
  SendOutlined,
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
import { buildStudent360TabItems } from '@/components/student/Student360Tabs';
import GuardianReportModal from '@/components/student/GuardianReportModal';
import { useTranslation } from '@/hooks/useTranslation';

import { studentApi } from '@/services/api/students';

// 🆕 Cập nhật lại đường dẫn import API của course theo cấu trúc mới
import { courseApi } from '@/services/api/course';
// Nếu báo lỗi không tìm thấy, đổi thành: import { courseApi } from '@/services/api/course/courseApi';

import type {
  Student,
  StudentDetail,
  StudentStatus,
  StudentCreatePayload,
  StudentUpdatePayload,
  GuardianPayload,
} from '@/services/types/student';

const { Option } = Select;
const { TextArea } = Input;
const { Text, Title } = Typography;

interface StudentStats {
  total: number;
  activeCount: number;
  inactiveCount: number;
}

const getCleanCourseName = (title?: string) =>
  (title || '').split('-')[0].trim();

const StudentListPage = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  // ══════════════════════════════════════════════════════════════
  // STATE
  // ══════════════════════════════════════════════════════════════
  const [data, setData] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudentStatus | undefined>();
  const [courseFilter, setCourseFilter] = useState<string | undefined>();
  const [riskOnlyFilter, setRiskOnlyFilter] = useState(false);
  const [courses, setCourses] = useState<Array<{ id: number; title: string; code?: string }>>([]);
  const fetchSeqRef = useRef(0);

  // Load courses for course filter dropdown
  useEffect(() => {
    courseApi
      .search({ page: 0, size: 500 })
      .then((res) => {
        if (res?.content) {
          setCourses(
            res.content.map((c) => ({
              id: c.id,
              title: c.title,
              code: c.code,
            })),
          );
        }
      })
      .catch(() => {});
  }, []);

  // Metrics
  const [stats, setStats] = useState<StudentStats>({
    total: 0,
    activeCount: 0,
    inactiveCount: 0,
  });

  // Modals & Drawer
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [updateModalVisible, setUpdateModalVisible] = useState(false);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [guardianModalVisible, setGuardianModalVisible] = useState(false);
  const [accountLockModalVisible, setAccountLockModalVisible] = useState(false);
  const [isLockingAction, setIsLockingAction] = useState<boolean>(true);
  const [lockLoading, setLockLoading] = useState(false);
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);

  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [studentDetail, setStudentDetail] = useState<StudentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportModalMode, setReportModalMode] = useState<'single' | 'bulk'>('single');
  const [reportTargetStudent, setReportTargetStudent] = useState<Student | null>(null);
  const [codeLookup, setCodeLookup] = useState('');
  const [codeLookupLoading, setCodeLookupLoading] = useState(false);

  const [createForm] = Form.useForm();
  const [updateForm] = Form.useForm();
  const [statusForm] = Form.useForm();
  const [guardianForm] = Form.useForm();
  const [accountLockForm] = Form.useForm();

  // ══════════════════════════════════════════════════════════════
  // FETCH STATS
  // ══════════════════════════════════════════════════════════════
  const fetchStats = useCallback(async () => {
    try {
      const [allRes, activeRes, inactiveRes] = await Promise.all([
        studentApi.search({ page: 0, size: 1 }),
        studentApi.search({ page: 0, size: 1, status: 'ACTIVE' }),
        studentApi.search({ page: 0, size: 1, status: 'INACTIVE' }),
      ]);
      setStats({
        total: allRes.totalElements,
        activeCount: activeRes.totalElements,
        inactiveCount: inactiveRes.totalElements,
      });
    } catch {
      // Fallback silently
    }
  }, []);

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

  // ══════════════════════════════════════════════════════════════
  // FETCH DATA
  // ══════════════════════════════════════════════════════════════
  const fetchData = useCallback(async () => {
    const reqSeq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const baseParams = {
        search: keyword.trim() || undefined,
        status: statusFilter,
        sortBy: 'createdAt',
        direction: 'desc' as const,
      };

      if (!courseFilter) {
        if (!riskOnlyFilter) {
          const res = await studentApi.search({
            ...baseParams,
            page,
            size: pageSize,
          });
          if (reqSeq !== fetchSeqRef.current) return;
          setData(res.content);
          setTotal(res.totalElements);
        } else {
          const res = await studentApi.search({
            ...baseParams,
            page: 0,
            size: 1000,
          });
          if (reqSeq !== fetchSeqRef.current) return;
          const riskList = (res.content || []).filter((s) => Boolean(s.attendanceRisk));
          setTotal(riskList.length);
          setData(riskList.slice(page * pageSize, (page + 1) * pageSize));
        }
      } else {
        const matchedCourseIds = courses
          .filter((c) => getCleanCourseName(c.title) === courseFilter)
          .map((c) => c.id);

        if (matchedCourseIds.length === 0) {
          if (reqSeq !== fetchSeqRef.current) return;
          setData([]);
          setTotal(0);
        } else if (matchedCourseIds.length === 1 && !riskOnlyFilter) {
          const res = await studentApi.search({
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
              studentApi.search({
                ...baseParams,
                courseId: id,
                page: 0,
                size: 1000,
              })
            )
          );
          if (reqSeq !== fetchSeqRef.current) return;
          const mergedMap = new Map<number, Student>();
          for (const res of responses) {
            for (const item of res.content || []) {
              if (!riskOnlyFilter || item.attendanceRisk) {
                mergedMap.set(item.id, item);
              }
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
      toast.error(e?.message || 'Không thể tải danh sách học viên');
      setData([]);
      setTotal(0);
    } finally {
      if (reqSeq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [page, pageSize, keyword, statusFilter, courseFilter, riskOnlyFilter, courses]);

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

  const handleStatusChange = (val?: StudentStatus) => {
    setStatusFilter(val);
    setPage(0);
  };

  const handleCourseChange = (val?: string) => {
    setCourseFilter(val);
    setPage(0);
  };

  const handleRefresh = () => {
    fetchData();
    fetchStats();
    toast.success('Đã làm mới dữ liệu học viên');
  };

  const handleResetFilters = () => {
    setKeyword('');
    setStatusFilter(undefined);
    setCourseFilter(undefined);
    setRiskOnlyFilter(false);
    setPage(0);
  };

  const loadStudentDetail = useCallback(async (id: number) => {
    setDetailLoading(true);
    try {
      const detail = await studentApi.getDetailById(id);
      setStudentDetail(detail);
      setSelectedStudent(detail);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Không thể tải chi tiết học viên');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Deep-link từ thông báo (?studentId=123 hoặc ?id=123)
  useEffect(() => {
    const rawId = searchParams.get('studentId') || searchParams.get('id');
    if (rawId) {
      const studentIdNum = Number(rawId);
      if (!Number.isNaN(studentIdNum) && studentIdNum > 0) {
        setDetailDrawerVisible(true);
        void loadStudentDetail(studentIdNum);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('studentId');
        nextParams.delete('id');
        setSearchParams(nextParams, { replace: true });
      }
    }
  }, [searchParams, setSearchParams, loadStudentDetail]);

  const handleOpenDetail = (student: Student) => {
    setSelectedStudent(student);
    setDetailDrawerVisible(true);
    loadStudentDetail(student.id);
  };

  const handleLookupByCode = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;
    setCodeLookupLoading(true);
    try {
      const found = await studentApi.getByCode(code);
      handleOpenDetail(found);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Không tìm thấy học viên với mã này');
    } finally {
      setCodeLookupLoading(false);
    }
  };

  // ══════════════════════════════════════════════════════════════
  // HANDLERS
  // ══════════════════════════════════════════════════════════════
  const handleCreateStudent = async (values: StudentCreatePayload) => {
    try {
      const res = await studentApi.create(values);
      toast.success(`Tạo học viên thành công! Mã: ${res.studentCode}`);
      setCreateModalVisible(false);
      createForm.resetFields();
      fetchData();
      fetchStats();
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Tạo học viên thất bại');
    }
  };

  const handleUpdateStudent = async (values: StudentUpdatePayload) => {
    if (!selectedStudent) return;
    try {
      const payload: StudentUpdatePayload = { ...values };
      if (!payload.password?.trim()) {
        delete payload.password;
      }
      await studentApi.update(selectedStudent.id, payload);
      toast.success('Cập nhật thông tin học viên thành công');
      setUpdateModalVisible(false);
      updateForm.resetFields();
      fetchData();
      fetchStats();
      if (detailDrawerVisible) loadStudentDetail(selectedStudent.id);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Cập nhật thất bại');
    }
  };

  const handleUpdateStatus = async (values: { status: StudentStatus; reason: string }) => {
    if (!selectedStudent) return;
    try {
      await studentApi.updateStatus(selectedStudent.id, values);
      toast.success('Cập nhật trạng thái thành công');
      setStatusModalVisible(false);
      statusForm.resetFields();
      fetchData();
      fetchStats();
      if (detailDrawerVisible) loadStudentDetail(selectedStudent.id);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Đổi trạng thái thất bại');
    }
  };

  const handleAddGuardian = async (values: GuardianPayload) => {
    if (!selectedStudent) return;
    try {
      await studentApi.addGuardian(selectedStudent.id, values);
      toast.success('Thêm người giám hộ thành công');
      setGuardianModalVisible(false);
      guardianForm.resetFields();
      if (detailDrawerVisible) loadStudentDetail(selectedStudent.id);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Thêm người giám hộ thất bại');
    }
  };

  const handleDeleteGuardian = async (guardianId: number) => {
    if (!selectedStudent) return;
    try {
      await studentApi.deleteGuardian(selectedStudent.id, guardianId);
      toast.success('Đã xóa người giám hộ');
      if (detailDrawerVisible) loadStudentDetail(selectedStudent.id);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Xóa người giám hộ thất bại');
    }
  };

  const handleDeleteStudent = async (id: number) => {
    try {
      await studentApi.delete(id);
      toast.success('Đã chuyển học viên sang trạng thái INACTIVE');
      fetchData();
      fetchStats();
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Thao tác thất bại');
    }
  };

  const handleLockAccount = async (values: { reason?: string }) => {
    if (!selectedStudent) return;
    setLockLoading(true);
    try {
      await studentApi.lockAccount(selectedStudent.id, {
        isLocked: isLockingAction,
        reason: values.reason?.trim() || undefined,
      });
      toast.success(
        isLockingAction
          ? 'Đã khóa tài khoản học viên và vô hiệu hóa các phiên đăng nhập'
          : 'Đã mở khóa tài khoản học viên thành công'
      );
      setAccountLockModalVisible(false);
      accountLockForm.resetFields();
      fetchData();
      fetchStats();
      if (detailDrawerVisible) {
        loadStudentDetail(selectedStudent.id);
      }
    } catch (err) {
      const e = err as { message?: string };
      toast.error(
        e?.message ||
          (isLockingAction ? 'Khóa tài khoản thất bại' : 'Mở khóa thất bại')
      );
    } finally {
      setLockLoading(false);
    }
  };

  // ══════════════════════════════════════════════════════════════
  // COLUMNS
  // ══════════════════════════════════════════════════════════════
  const columns: ColumnsType<Student> = useMemo(
    () => [
      {
        title: t('student.code'),
        dataIndex: 'studentCode',
        width: 150,
        render: (code: string, record: Student) => (
          <Tag
            color="blue"
            style={{
              fontFamily: 'monospace',
              fontWeight: 700,
              fontSize: 13,
              borderRadius: 6,
              padding: '3px 8px',
              cursor: 'pointer',
              border: '1px solid #bfdbfe',
              background: '#eff6ff',
              color: '#1d4ed8',
              letterSpacing: '0.02em',
              transition: 'all 0.2s',
            }}
            onClick={() => handleOpenDetail(record)}
          >
            {code}
          </Tag>
        ),
      },
      {
        title: t('student.fullName'),
        key: 'student',
        width: 250,
        render: (_, record: Student) => (
          <div className="flex items-center gap-2.5">
            <UserAvatar name={record.fullName} size={38} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="font-semibold text-sm text-slate-900 cursor-pointer leading-snug hover:text-blue-600 transition-colors"
                  onClick={() => handleOpenDetail(record)}
                >
                  {record.fullName}
                </span>
                {record.isAccountLocked && (
                  <Tooltip title={t('student.accountLocked')}>
                    <Tag
                      color="error"
                      className="!rounded-full !px-1.5 !text-[11px] !m-0 !leading-[18px] !inline-flex !items-center !gap-1"
                    >
                      <LockOutlined className="text-[10px]" />
                      <span>{t('user.locked')}</span>
                    </Tag>
                  </Tooltip>
                )}
                {record.attendanceRisk && (
                  <Tooltip title={record.attendanceRiskReason || 'Học viên có nguy cơ nghỉ học'}>
                    <Tag
                      color="error"
                      icon={<WarningOutlined />}
                      className="!rounded-full !px-1.5 !text-[11px] !m-0 !leading-[18px] !inline-flex !items-center !gap-1"
                    >
                      Nguy cơ nghỉ
                    </Tag>
                  </Tooltip>
                )}
              </div>
              <div className="flex items-center gap-2.5 mt-1">
                {record.phone && (
                  <a
                    href={`tel:${record.phone}`}
                    className="text-xs text-slate-500 hover:text-blue-600 inline-flex items-center gap-1 transition-colors"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <PhoneOutlined className="text-[11px] text-slate-400" />
                    <span>{record.phone}</span>
                  </a>
                )}
                {record.email && (
                  <a
                    href={`mailto:${record.email}`}
                    className="text-xs text-slate-500 hover:text-blue-600 inline-flex items-center gap-1 transition-colors"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MailOutlined className="text-[11px] text-slate-400" />
                    <span>{record.email}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        title: t('student.dob'),
        dataIndex: 'dateOfBirth',
        width: 130,
        render: (dob?: string) =>
          dob ? (
            <Space size={4} className="text-slate-600 text-[13px]">
              <CalendarOutlined className="text-slate-400 text-xs" />
              <span>{dob}</span>
            </Space>
          ) : (
            <Text type="secondary">—</Text>
          ),
      },
      {
        title: t('common.status'),
        dataIndex: 'status',
        width: 140,
        render: (status: StudentStatus) => <StatusTag status={status} />,
      },
      {
        title: t('student.origin'),
        dataIndex: 'leadId',
        width: 150,
        render: (leadId?: number) =>
          leadId ? (
            <Tag
              color="cyan"
              icon={<LinkOutlined />}
              className="!rounded-full !px-2.5 !py-0.5 !font-medium !border-0 !bg-cyan-50 !text-cyan-700"
            >
              {t('student.fromLead')} #{leadId}
            </Tag>
          ) : (
            <Tag
              color="default"
              className="!rounded-full !px-2.5 !py-0.5 !font-medium !border-0 !bg-slate-100 !text-slate-600"
            >
              {t('student.direct')}
            </Tag>
          ),
      },
      {
        title: t('student.enrollDate'),
        dataIndex: 'createdAt',
        width: 140,
        render: (date: string) => <DateDisplay value={date} format="short" />,
      },
      {
        title: t('common.actions'),
        key: 'actions',
        fixed: 'right',
        width: 130,
        render: (_, record: Student) => {
          return (
          <Space size={4}>
            <Tooltip title={t('student.tooltip.view')}>
              <Button
                type="text"
                shape="circle"
                className="action-btn-circle view"
                icon={<EyeOutlined style={{ fontSize: 15 }} />}
                onClick={() => handleOpenDetail(record)}
              />
            </Tooltip>

            <Tooltip title={t('student.tooltip.edit')}>
              <Button
                type="text"
                shape="circle"
                className="action-btn-circle edit"
                icon={<EditOutlined style={{ fontSize: 15 }} />}
                onClick={() => {
                  setSelectedStudent(record);
                  updateForm.setFieldsValue({
                    fullName: record.fullName,
                    phone: record.phone,
                    email: record.email,
                    dateOfBirth: record.dateOfBirth,
                    address: record.address,
                  });
                  setUpdateModalVisible(true);
                }}
              />
            </Tooltip>

            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  {
                    key: 'guardian',
                    icon: <UsergroupAddOutlined style={{ color: '#08979c' }} />,
                    label: t('student.tooltip.addGuardian'),
                    onClick: () => {
                      setSelectedStudent(record);
                      guardianForm.resetFields();
                      setGuardianModalVisible(true);
                    },
                  },
                  {
                    key: 'notify-guardian',
                    icon: <SendOutlined style={{ color: '#2563eb' }} />,
                    label: 'Gửi báo cáo phụ huynh',
                    onClick: () => {
                      setReportModalMode('single');
                      setReportTargetStudent(record);
                      setReportModalOpen(true);
                    },
                  },
                  {
                    key: 'status',
                    icon: <SyncOutlined style={{ color: '#722ed1' }} />,
                    label: t('student.tooltip.changeStatus'),
                    onClick: () => {
                      setSelectedStudent(record);
                      statusForm.setFieldsValue({
                        status: record.status,
                      });
                      setStatusModalVisible(true);
                    },
                  },
                  {
                    key: 'lock',
                    icon: record.isAccountLocked ? (
                      <UnlockOutlined style={{ color: '#059669' }} />
                    ) : (
                      <LockOutlined style={{ color: '#d97706' }} />
                    ),
                    label: record.isAccountLocked
                      ? t('student.tooltip.unlockAccount')
                      : t('student.tooltip.lockAccount'),
                    onClick: () => {
                      setSelectedStudent(record);
                      setIsLockingAction(!record.isAccountLocked);
                      accountLockForm.resetFields();
                      setAccountLockModalVisible(true);
                    },
                  },
                  {
                    type: 'divider',
                  },
                  {
                    key: 'delete',
                    danger: true,
                    icon: <DeleteOutlined />,
                    label: t('student.tooltip.inactivate'),
                    onClick: () => {
                      Modal.confirm({
                        title: t('student.popconfirm.inactivateTitle'),
                        content: t('student.popconfirm.inactivateDesc'),
                        okText: t('common.confirm'),
                        cancelText: t('common.cancel'),
                        okButtonProps: { danger: true },
                        onOk: () => handleDeleteStudent(record.id),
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
    [t, updateForm, statusForm, guardianForm, accountLockForm]
  );

  const hasActiveFilters = Boolean(
    keyword || statusFilter || courseFilter !== undefined || riskOnlyFilter
  );

  return (
    <PageContainer>
      <PageHeader
        title={t('student.title')}
        subtitle={t('student.subtitle')}
        badge={
          <Tag
            color="purple"
            style={{
              borderRadius: 12,
              fontWeight: 600,
              fontSize: 12,
              padding: '2px 10px',
              border: 'none',
              background: '#f5f3ff',
              color: '#7c3aed',
            }}
          >
            Academics & Students
          </Tag>
        }
        extra={
          <Space>
            <Button
              icon={<SendOutlined />}
              onClick={() => {
                setReportModalMode('bulk');
                setReportTargetStudent(null);
                setReportModalOpen(true);
              }}
              style={{ borderRadius: 8, height: 38, fontWeight: 500 }}
            >
              Gửi báo cáo hàng loạt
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
              {t('student.create')}
            </Button>
          </Space>
        }
      />

      {/* ── KPI Metric Cards ── */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} lg={8}>
          <StatsCard
            title={t('student.total')}
            value={stats.total}
            icon={<UserOutlined />}
            color="#2563eb"
            bgColor="#eff6ff"
            active={!statusFilter && !courseFilter && !riskOnlyFilter}
            onClick={() => {
              setStatusFilter(undefined);
              setCourseFilter(undefined);
              setRiskOnlyFilter(false);
              setPage(0);
            }}
            tooltip={t('student.stats.allTooltip')}
          />
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <StatsCard
            title={t('student.active')}
            value={stats.activeCount}
            icon={<CheckCircleOutlined />}
            color="#10b981"
            bgColor="#ecfdf5"
            active={statusFilter === 'ACTIVE'}
            onClick={() => {
              setStatusFilter(statusFilter === 'ACTIVE' ? undefined : 'ACTIVE');
              setPage(0);
            }}
            tagText={t('status.ACTIVE')}
            tagColor="success"
            tooltip={t('student.stats.activeTooltip')}
          />
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <StatsCard
            title={t('student.inactive')}
            value={stats.inactiveCount}
            icon={<StopOutlined />}
            color="#ef4444"
            bgColor="#fef2f2"
            active={statusFilter === 'INACTIVE'}
            onClick={() => {
              setStatusFilter(statusFilter === 'INACTIVE' ? undefined : 'INACTIVE');
              setPage(0);
            }}
            tagText={t('status.INACTIVE')}
            tagColor="error"
            tooltip={t('student.stats.inactiveTooltip')}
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
          dataSource={data}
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
          searchPlaceholder={t('student.filter.searchPlaceholder')}
          extra={
            <Space wrap size={10}>
              <Input.Search
                placeholder={t('student.codeLookupPlaceholder')}
                allowClear
                enterButton={t('student.codeLookupBtn')}
                loading={codeLookupLoading}
                value={codeLookup}
                onChange={(e) => setCodeLookup(e.target.value)}
                onSearch={handleLookupByCode}
                style={{ width: 230 }}
              />

              <Select
                showSearch
                allowClear
                placeholder={t('student.filter.course')}
                style={{ width: 220, height: 38 }}
                value={courseFilter}
                onChange={handleCourseChange}
                optionFilterProp="label"
                options={courseFilterOptions}
              />

              <Select
                placeholder={t('student.filter.status')}
                allowClear
                style={{ width: 180, height: 38 }}
                value={statusFilter}
                onChange={handleStatusChange}
              >
                <Option value="ACTIVE">
                  <Badge status="success" text={t('student.filter.active')} />
                </Option>
                <Option value="INACTIVE">
                  <Badge status="error" text={t('student.filter.inactive')} />
                </Option>
              </Select>

              <Tooltip title={t('student.filter.attendanceRiskTooltip')}>
                <Button
                  danger={riskOnlyFilter}
                  type={riskOnlyFilter ? 'primary' : 'default'}
                  icon={<WarningOutlined />}
                  onClick={() => {
                    setRiskOnlyFilter((prev) => !prev);
                    setPage(0);
                  }}
                  className="!rounded-lg !h-[38px]"
                >
                  {t('student.filter.attendanceRisk')}
                </Button>
              </Tooltip>

              {hasActiveFilters && (
                <Button
                  icon={<ClearOutlined />}
                  onClick={handleResetFilters}
                  className="!rounded-lg !h-[38px] !border-slate-200 hover:!border-slate-300"
                >
                  {t('common.clearFilter')}
                </Button>
              )}
            </Space>
          }
        />
      </Card>

      {/* ── Modal Thêm học viên ── */}
      <Modal
        title={
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
              <UserOutlined className="text-blue-600 text-lg" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">
                {t('student.modal.createTitle')}
              </div>
              <div className="text-xs text-slate-500 font-normal">
                Tạo hồ sơ học viên mới trong hệ thống đào tạo
              </div>
            </div>
          </div>
        }
        open={createModalVisible}
        onCancel={() => setCreateModalVisible(false)}
        onOk={() => createForm.submit()}
        okText={t('student.create')}
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-primary-gradient !rounded-lg !h-[38px] !border-0' }}
        cancelButtonProps={{ className: '!rounded-lg !h-[38px]' }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 16px' }} />
        <Alert
          message={t('student.modal.codeRuleAlert')}
          description={t('student.modal.codeRuleDesc')}
          type="info"
          showIcon
          className="!mb-4 !rounded-lg"
        />

        <Form form={createForm} layout="vertical" onFinish={handleCreateStudent}>
          <Form.Item
            name="fullName"
            label={t('student.fullName')}
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input
              prefix={<UserOutlined className="text-slate-400" />}
              placeholder={t('student.modal.namePlaceholder')}
              className="!h-[38px] !rounded-lg"
            />
          </Form.Item>
          <Form.Item name="phone" label={t('student.phone')}>
            <Input
              prefix={<PhoneOutlined className="text-slate-400" />}
              placeholder={t('student.modal.phonePlaceholder')}
              className="!h-[38px] !rounded-lg"
            />
          </Form.Item>
          <Form.Item name="email" label={t('student.email')} rules={[{ type: 'email' }]}>
            <Input
              prefix={<MailOutlined className="text-slate-400" />}
              placeholder={t('student.modal.emailPlaceholder')}
              className="!h-[38px] !rounded-lg"
            />
          </Form.Item>
          <Form.Item name="dateOfBirth" label={t('student.modal.dob')}>
            <Input
              prefix={<CalendarOutlined className="text-slate-400" />}
              placeholder="2005-08-20"
              className="!h-[38px] !rounded-lg"
            />
          </Form.Item>
          <Form.Item name="address" label={t('student.modal.address')}>
            <TextArea
              rows={2}
              placeholder={t('student.modal.addressPlaceholder')}
              className="!rounded-lg"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Sửa học viên ── */}
      <Modal
        title={
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center">
              <EditOutlined className="text-amber-600 text-lg" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">
                {t('student.modal.editTitle')}: {selectedStudent?.studentCode}
              </div>
              <div className="text-xs text-slate-500 font-normal">
                Cập nhật thông tin định danh và liên hệ của học viên
              </div>
            </div>
          </div>
        }
        open={updateModalVisible}
        onCancel={() => setUpdateModalVisible(false)}
        onOk={() => updateForm.submit()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-primary-gradient', style: { borderRadius: 8, height: 38, border: 'none' } }}
        cancelButtonProps={{ style: { borderRadius: 8, height: 38 } }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 20px' }} />
        <Form form={updateForm} layout="vertical" onFinish={handleUpdateStudent}>
          <Form.Item
            name="fullName"
            label={t('student.fullName')}
            rules={[{ required: true, message: 'Vui lòng nhập họ tên' }]}
          >
            <Input
              prefix={<UserOutlined style={{ color: '#94a3b8' }} />}
              style={{ height: 38, borderRadius: 8 }}
            />
          </Form.Item>
          <Form.Item name="phone" label={t('student.phone')}>
            <Input
              prefix={<PhoneOutlined style={{ color: '#94a3b8' }} />}
              style={{ height: 38, borderRadius: 8 }}
            />
          </Form.Item>
          <Form.Item name="email" label={t('student.email')} rules={[{ type: 'email' }]}>
            <Input
              prefix={<MailOutlined className="text-slate-400" />}
              className="!h-[38px] !rounded-lg"
            />
          </Form.Item>
          <Form.Item name="dateOfBirth" label={t('student.modal.dob')}>
            <Input
              prefix={<CalendarOutlined className="text-slate-400" />}
              placeholder="YYYY-MM-DD"
              className="!h-[38px] !rounded-lg"
            />
          </Form.Item>
          <Form.Item
            name="password"
            label="Mật khẩu tài khoản mới"
            tooltip="Để trống nếu không muốn thay đổi mật khẩu. Nếu nhập, mật khẩu phải có ít nhất 6 ký tự."
            rules={[{ min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự' }]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
              placeholder="Nhập mật khẩu mới cho học viên (nếu muốn đổi)"
              style={{ height: 38, borderRadius: 8 }}
            />
          </Form.Item>
          <Form.Item name="address" label={t('student.modal.address')}>
            <TextArea rows={2} className="!rounded-lg" />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Đổi trạng thái ── */}
      <Modal
        title={
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center">
              <SyncOutlined className="text-emerald-600 text-lg" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">
                {t('student.modal.statusTitle')}: {selectedStudent?.studentCode}
              </div>
              <div className="text-xs text-slate-500 font-normal">
                Chuyển đổi trạng thái học tập hoặc bảo lưu của học viên
              </div>
            </div>
          </div>
        }
        open={statusModalVisible}
        onCancel={() => setStatusModalVisible(false)}
        onOk={() => statusForm.submit()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-primary-gradient !rounded-lg !h-[38px] !border-0' }}
        cancelButtonProps={{ className: '!rounded-lg !h-[38px]' }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 20px' }} />
        <Form form={statusForm} layout="vertical" onFinish={handleUpdateStatus}>
          <Form.Item
            name="status"
            label={t('student.modal.statusNew')}
            rules={[{ required: true, message: 'Vui lòng chọn trạng thái' }]}
          >
            <Select className="!h-[38px] !rounded-lg">
              <Option value="ACTIVE">
                <Tag color="success">{t('student.filter.active')}</Tag>
              </Option>
              <Option value="INACTIVE">
                <Tag color="error">{t('student.filter.inactive')}</Tag>
              </Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="reason"
            label={t('student.modal.statusReason')}
            rules={[{ required: true, message: 'Bắt buộc nhập lý do thay đổi trạng thái' }]}
          >
            <TextArea
              rows={3}
              placeholder={t('student.modal.reasonPlaceholder')}
              className="!rounded-lg"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Thêm Người giám hộ ── */}
      <Modal
        title={
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center">
              <UsergroupAddOutlined className="text-purple-600 text-lg" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">
                {t('student.modal.guardianTitle')}: {selectedStudent?.studentCode}
              </div>
              <div className="text-xs text-slate-500 font-normal">
                Thêm thông tin phụ huynh hoặc người bảo hộ học viên
              </div>
            </div>
          </div>
        }
        open={guardianModalVisible}
        onCancel={() => setGuardianModalVisible(false)}
        onOk={() => guardianForm.submit()}
        okText={t('student.addGuardian')}
        cancelText={t('common.cancel')}
        okButtonProps={{ className: 'btn-primary-gradient !rounded-lg !h-[38px] !border-0' }}
        cancelButtonProps={{ className: '!rounded-lg !h-[38px]' }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 20px' }} />
        <Form form={guardianForm} layout="vertical" onFinish={handleAddGuardian}>
          <Form.Item
            name="fullName"
            label={t('student.modal.guardianName')}
            rules={[{ required: true, message: 'Vui lòng nhập họ tên' }]}
          >
            <Input
              prefix={<UserOutlined className="text-slate-400" />}
              placeholder="Nguyễn Văn B"
              className="!h-[38px] !rounded-lg"
            />
          </Form.Item>
          <Form.Item
            name="relationship"
            label={t('student.modal.guardianRelation')}
            rules={[{ required: true, message: 'Vui lòng chọn hoặc nhập quan hệ' }]}
          >
            <Select placeholder={t('student.modal.guardianRelation')} className="!h-[38px]">
              <Option value="Cha">Cha</Option>
              <Option value="Mẹ">Mẹ</Option>
              <Option value="Anh/Chị">Anh/Chị</Option>
              <Option value="Người bảo hộ">Người bảo hộ hợp pháp</Option>
              <Option value="Khác">Khác</Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="phone"
            label={t('student.modal.guardianPhone')}
            rules={[{ required: true, message: 'Vui lòng nhập số điện thoại' }]}
          >
            <Input
              prefix={<PhoneOutlined className="text-slate-400" />}
              placeholder="0909888999"
              className="!h-[38px] !rounded-lg"
            />
          </Form.Item>
          <Form.Item name="email" label={t('student.modal.guardianEmail')} rules={[{ type: 'email' }]}>
            <Input
              prefix={<MailOutlined className="text-slate-400" />}
              placeholder="phuhuynh@example.com"
              className="!h-[38px] !rounded-lg"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Khóa / Mở khóa tài khoản học viên ── */}
      <Modal
        title={
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                isLockingAction ? 'bg-rose-50 text-rose-500' : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              {isLockingAction ? (
                <LockOutlined className="text-lg" />
              ) : (
                <UnlockOutlined className="text-lg" />
              )}
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">
                {isLockingAction ? t('student.modal.lockTitle') : t('student.modal.unlockTitle')}: {selectedStudent?.studentCode}
              </div>
              <div className="text-xs text-slate-500 font-normal">
                {selectedStudent?.fullName} ({selectedStudent?.email || 'Chưa có email'})
              </div>
            </div>
          </div>
        }
        open={accountLockModalVisible}
        onCancel={() => setAccountLockModalVisible(false)}
        onOk={() => accountLockForm.submit()}
        confirmLoading={lockLoading}
        okText={isLockingAction ? t('student.lockAccount') : t('student.unlockAccount')}
        cancelText={t('common.cancel')}
        okButtonProps={{
          danger: isLockingAction,
          className: `!rounded-lg !h-[38px] ${
            !isLockingAction ? '!bg-emerald-600 !border-emerald-600 !text-white hover:!bg-emerald-700' : ''
          }`,
        }}
        cancelButtonProps={{ className: '!rounded-lg !h-[38px]' }}
        destroyOnClose
      >
        <Divider style={{ margin: '12px 0 16px' }} />
        <Alert
          type={isLockingAction ? 'warning' : 'info'}
          showIcon
          className="!mb-4 !rounded-lg"
          message={
            isLockingAction
              ? t('student.modal.lockWarning')
              : t('student.modal.unlockNotice')
          }
        />
        <Form form={accountLockForm} layout="vertical" onFinish={handleLockAccount}>
          <Form.Item
            name="reason"
            label={isLockingAction ? t('student.modal.lockReason') : t('student.modal.unlockReason')}
          >
            <TextArea
              rows={3}
              placeholder={
                isLockingAction
                  ? t('student.modal.lockReasonPlaceholder')
                  : t('student.modal.unlockReasonPlaceholder')
              }
              className="!rounded-lg"
            />
          </Form.Item>
        </Form>
      </Modal>


      {/* ── Drawer Chi tiết Học viên ── */}
      <Drawer
        title={
          <div className="flex items-center gap-3.5">
            <UserAvatar name={selectedStudent?.fullName} size={46} />
            <div>
              <div className="text-[17px] font-bold text-slate-900 tracking-tight">
                {selectedStudent?.fullName}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <Tag
                  color="blue"
                  className="!font-mono !font-bold !rounded"
                >
                  {selectedStudent?.studentCode}
                </Tag>
                <StatusTag status={selectedStudent?.status || 'ACTIVE'} />
                {(selectedStudent?.isAccountLocked || studentDetail?.isAccountLocked) && (
                  <Tag color="error" icon={<LockOutlined />}>
                    {t('user.locked')}
                  </Tag>
                )}
                {(selectedStudent?.attendanceRisk || studentDetail?.attendanceRisk) && (
                  <Tooltip title={studentDetail?.attendanceRiskReason || selectedStudent?.attendanceRiskReason || 'Học viên có nguy cơ nghỉ học'}>
                    <Tag color="error" icon={<WarningOutlined />}>
                      Nguy cơ nghỉ học
                    </Tag>
                  </Tooltip>
                )}
              </div>
            </div>
          </div>
        }
        placement="right"
        width={860}
        open={detailDrawerVisible}
        onClose={() => setDetailDrawerVisible(false)}
        extra={
          <Space>
            {studentDetail && (
              <Button
                icon={<SendOutlined />}
                className="!rounded-lg !h-9 !font-medium"
                onClick={() => {
                  setReportModalMode('single');
                  setReportTargetStudent(studentDetail);
                  setReportModalOpen(true);
                }}
              >
                Gửi báo cáo
              </Button>
            )}
            {studentDetail && (
              studentDetail.isAccountLocked ? (
                <Button
                  className="!rounded-lg !h-9 !font-medium !border-emerald-500 !text-emerald-600 !bg-emerald-50 hover:!bg-emerald-100"
                  icon={<UnlockOutlined />}
                  onClick={() => {
                    setSelectedStudent(studentDetail);
                    setIsLockingAction(false);
                    accountLockForm.resetFields();
                    setAccountLockModalVisible(true);
                  }}
                >
                  {t('student.unlockAccount')}
                </Button>
              ) : (
                <Button
                  danger
                  className="!rounded-lg !h-9 !font-medium !bg-rose-50"
                  icon={<LockOutlined />}
                  onClick={() => {
                    setSelectedStudent(studentDetail);
                    setIsLockingAction(true);
                    accountLockForm.resetFields();
                    setAccountLockModalVisible(true);
                  }}
                >
                  {t('student.lockAccount')}
                </Button>
              )
            )}
            <Button
              type="primary"
              icon={<UsergroupAddOutlined />}
              onClick={() => {
                guardianForm.resetFields();
                setGuardianModalVisible(true);
              }}
              className="btn-primary-gradient"
              style={{
                borderRadius: 8,
                height: 36,
                fontWeight: 500,
                border: 'none',
              }}
            >
              {t('student.addGuardian')}
            </Button>
          </Space>
        }
      >
        {detailLoading || !studentDetail ? (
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
                    <UserOutlined /> {t('student.tabProfile')}
                  </span>
                ),
                children: (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <Card
                      size="small"
                      title={t('student.drawer.basicInfo')}
                      bordered={false}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #f1f5f9',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
                        borderRadius: 10,
                      }}
                    >
                      <Descriptions column={{ xs: 1, sm: 2 }} size="small">
                        <Descriptions.Item label={t('student.code')}>
                          <Tag
                            color="blue"
                            style={{
                              fontFamily: 'monospace',
                              fontWeight: 700,
                              fontSize: 13,
                              borderRadius: 4,
                            }}
                          >
                            {studentDetail.studentCode}
                          </Tag>
                        </Descriptions.Item>
                        <Descriptions.Item label={t('common.status')}>
                          <StatusTag status={studentDetail.status} />
                        </Descriptions.Item>
                        <Descriptions.Item label={t('student.fullName')}>
                          <strong>{studentDetail.fullName}</strong>
                        </Descriptions.Item>
                        <Descriptions.Item label={t('student.phone')}>
                          {studentDetail.phone ? (
                            <a href={`tel:${studentDetail.phone}`} style={{ color: '#1677ff', fontWeight: 500 }}>
                              {studentDetail.phone}
                            </a>
                          ) : (
                            '—'
                          )}
                        </Descriptions.Item>
                        <Descriptions.Item label={t('student.email')}>
                          {studentDetail.email ? (
                            <a href={`mailto:${studentDetail.email}`} style={{ color: '#1677ff' }}>
                              {studentDetail.email}
                            </a>
                          ) : (
                            '—'
                          )}
                        </Descriptions.Item>
                        <Descriptions.Item label={t('student.dob')}>{studentDetail.dateOfBirth || '—'}</Descriptions.Item>
                        <Descriptions.Item label={t('student.origin')}>
                          {studentDetail.leadId ? (
                            <Tag color="cyan">{t('student.fromLead')} #{studentDetail.leadId}</Tag>
                          ) : (
                            <Tag color="default">{t('student.direct')}</Tag>
                          )}
                        </Descriptions.Item>
                        <Descriptions.Item label={t('student.enrollDate')}>
                          <DateDisplay value={studentDetail.createdAt} format="long" />
                        </Descriptions.Item>
                        <Descriptions.Item label={t('student.accountStatus')}>
                          {studentDetail.hasAccount ? (
                            studentDetail.isAccountLocked ? (
                              <Tag color="error" icon={<LockOutlined />}>
                                {t('student.accountLocked')}
                              </Tag>
                            ) : (
                              <Tag color="success" icon={<CheckCircleOutlined />}>
                                {t('student.accountActive')}
                              </Tag>
                            )
                          ) : (
                            <Tag color="default">{t('student.accountUnlinked')}</Tag>
                          )}
                        </Descriptions.Item>
                      </Descriptions>
                    </Card>

                    <Card
                      size="small"
                      title={t('student.drawer.address')}
                      bordered={false}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #f1f5f9',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
                        borderRadius: 10,
                      }}
                    >
                      <Space>
                        <HomeOutlined style={{ color: '#94a3b8' }} />
                        <span>{studentDetail.address || '—'}</span>
                      </Space>
                    </Card>
                  </div>
                ),
              },
              ...buildStudent360TabItems(studentDetail),
              {
                key: 'guardians',
                label: (
                  <span>
                    <TeamOutlined /> {t('student.tabGuardians')} ({studentDetail.guardians?.length || 0})
                  </span>
                ),
                children: (
                  <div style={{ marginTop: 8 }}>
                    {(!studentDetail.guardians || studentDetail.guardians.length === 0) ? (
                      <div style={{ textAlign: 'center', padding: '30px 0', color: '#94a3b8' }}>
                        {t('student.drawer.emptyGuardians')}
                      </div>
                    ) : (
                      <Row gutter={[12, 12]}>
                        {studentDetail.guardians.map((g) => (
                          <Col xs={24} key={g.id}>
                            <Card
                              size="small"
                              bordered={false}
                              style={{
                                background: '#ffffff',
                                borderRadius: 10,
                                border: '1px solid #f1f5f9',
                                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.03)',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Space>
                                  <UserAvatar name={g.fullName} size={34} />
                                  <div>
                                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{g.fullName}</div>
                                    <Tag color="blue" style={{ fontSize: 11, borderRadius: 4, marginTop: 2 }}>
                                      {g.relationship}
                                    </Tag>
                                  </div>
                                </Space>
                                <Popconfirm
                                  title={t('student.popconfirm.deleteGuardianTitle')}
                                  onConfirm={() => handleDeleteGuardian(g.id)}
                                  okText={t('common.delete')}
                                  cancelText={t('common.cancel')}
                                  okButtonProps={{ danger: true }}
                                >
                                  <Button danger type="text" shape="circle" icon={<DeleteOutlined />} size="small" />
                                </Popconfirm>
                              </div>
                              <Divider style={{ margin: '8px 0' }} />
                              <div style={{ display: 'flex', gap: 16, fontSize: 13 }}>
                                <Space size={4}>
                                  <PhoneOutlined style={{ color: '#94a3b8' }} />
                                  <a href={`tel:${g.phone}`} style={{ color: '#1677ff', fontWeight: 500 }}>
                                    {g.phone}
                                  </a>
                                </Space>
                                {g.email && (
                                  <Space size={4}>
                                    <MailOutlined style={{ color: '#94a3b8' }} />
                                    <a href={`mailto:${g.email}`} style={{ color: '#1677ff' }}>
                                      {g.email}
                                    </a>
                                  </Space>
                                )}
                              </div>
                            </Card>
                          </Col>
                        ))}
                      </Row>
                    )}
                  </div>
                ),
              },
              {
                key: 'history',
                label: (
                  <span>
                    <BookOutlined /> {t('student.tabHistory')} ({studentDetail.academicHistories?.length || 0})
                  </span>
                ),
                children: (
                  <div>
                    {(!studentDetail.academicHistories || studentDetail.academicHistories.length === 0) ? (
                      <div style={{ textAlign: 'center', padding: '30px 0', color: '#94a3b8' }}>
                        {t('student.drawer.emptyHistory')}
                      </div>
                    ) : (
                      <Timeline
                        style={{ marginTop: 12 }}
                        items={studentDetail.academicHistories.map((h) => ({
                          color: 'green',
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
                                    Course #{h.courseId || '—'}
                                  </Tag>
                                  {h.classId && (
                                    <Tag color="cyan" style={{ borderRadius: 4 }}>
                                      Class #{h.classId}
                                    </Tag>
                                  )}
                                  {h.finalGrade !== undefined && (
                                    <Tag color="gold" style={{ fontWeight: 700, borderRadius: 4 }}>
                                      Grade: {h.finalGrade}
                                    </Tag>
                                  )}
                                </Space>
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  <DateDisplay value={h.createdAt} format="long" />
                                </Text>
                              </div>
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
                    <FileTextOutlined /> {t('student.tabLogs')}
                  </span>
                ),
                children: (
                  <div style={{ marginTop: 12 }}>
                    <Title level={5} style={{ fontSize: 14 }}>
                      {t('student.drawer.auditTitle')}
                    </Title>
                    <Timeline
                      items={(studentDetail.statusLogs || []).map((l) => ({
                        children: (
                          <div style={{ marginBottom: 6 }}>
                            <Space>
                              <Tag>{l.oldStatus || 'NONE'}</Tag>
                              <span>➔</span>
                              <StatusTag status={l.newStatus} />
                            </Space>
                            {l.reason && (
                              <div style={{ marginTop: 4, color: '#334155' }}>
                                {t('student.drawer.reason')}: {l.reason}
                              </div>
                            )}
                            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                              {t('student.drawer.updatedBy')}: #{l.changedBy || 'System'} |{' '}
                              <DateDisplay value={l.changedAt} format="long" />
                            </div>
                          </div>
                        ),
                      }))}
                    />
                  </div>
                ),
              },
            ]}
          />
        )}
      </Drawer>

      <GuardianReportModal
        open={reportModalOpen}
        mode={reportModalMode}
        student={reportTargetStudent}
        courses={courses}
        defaultCourseId={courses.find((c) => getCleanCourseName(c.title) === courseFilter)?.id}
        onClose={() => setReportModalOpen(false)}
      />

    </PageContainer>
  );
};

export default StudentListPage;
