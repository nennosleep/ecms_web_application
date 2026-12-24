import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Alert, Button, Card, DatePicker, Descriptions, Form, Image, Input, Modal, Popconfirm, Select, Space, Table,
  Tag, Tooltip, Typography,
} from 'antd';
import {
  CheckCircleOutlined, ClockCircleOutlined, EditOutlined, ExclamationCircleOutlined,
  EyeOutlined, FilePdfOutlined, FileTextOutlined, ReloadOutlined, StopOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import StatsCard from '@/components/common/StatsCard';
import ThumbnailUpload from '@/components/common/ThumbnailUpload';
import { tuitionApi } from '@/services/api/tuition';
import type {
  InvoiceResponse, InvoiceStatus,
} from '@/services/types/tuition';
import { printTuitionInvoice } from '@/utils/printTuitionInvoice';
import { showError } from '@/utils/errorHelper';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';

type InvoiceAction = 'update' | 'cash' | 'transfer' | 'extend' | 'cancel' | 'link' | null;
const { Text } = Typography;
const invoiceColor: Record<InvoiceStatus, string> = { PENDING: 'gold', PAID: 'green', OVERDUE: 'red', CANCELLED: 'default' };
const statusLabels: Record<InvoiceStatus, string> = {
  PENDING: 'Chờ thanh toán', PAID: 'Đã thanh toán', OVERDUE: 'Quá hạn', CANCELLED: 'Đã hủy',
};
const methodLabels: Record<string, string> = {
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản',
};
const dateText = (value?: string | null) => value ? dayjs(value).format('DD/MM/YYYY HH:mm') : 'Chưa cập nhật';
const moneyText = (value?: number | null) => value == null ? 'Chưa cập nhật' : `${Number(value).toLocaleString('vi-VN')} ₫`;

export default function TuitionPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedInvoiceId = Number(searchParams.get('invoiceId'));
  const invoiceNotificationRefreshToken = searchParams.get('_t');
  const { t } = useTranslation();
  const canCancelInvoice = user?.roleCode === 'ADMIN' || user?.roleCode === 'ACCOUNTANT';
  const canReconcileEnrollment = canCancelInvoice;
  // ===== Hóa đơn =====
  const [invoiceRows, setInvoiceRows] = useState<InvoiceResponse[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus | undefined>();
  const [courseType, setCourseType] = useState<'ONLINE' | 'OFFLINE' | undefined>();
  const [stats, setStats] = useState({ total: 0, pending: 0, paid: 0, overdue: 0, cancelled: 0 });
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [invoiceNotificationRefreshKey, setInvoiceNotificationRefreshKey] = useState(0);
  const [invoiceAction, setInvoiceAction] = useState<InvoiceAction>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceResponse | null>(null);
  const [detailInvoice, setDetailInvoice] = useState<InvoiceResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [invoiceForm] = Form.useForm();
  const [unmatchedPaidInvoices, setUnmatchedPaidInvoices] = useState<InvoiceResponse[]>([]);
  const [loadingUnmatchedPaid, setLoadingUnmatchedPaid] = useState(false);
  const [retryingInvoiceId, setRetryingInvoiceId] = useState<number | null>(null);
  const [unmatchedCourseType, setUnmatchedCourseType] = useState<'ONLINE' | 'OFFLINE' | undefined>();
  const [unmatchedSearchInput, setUnmatchedSearchInput] = useState('');
  const [unmatchedSearch, setUnmatchedSearch] = useState('');
  const [unmatchedPagination, setUnmatchedPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  const loadInvoices = useCallback(async (page = 1, pageSize = 10) => {
    setLoadingInvoices(true);
    try {
      const result = await tuitionApi.searchInvoices({
        type: 'TUITION_PAYMENT',
        page: page - 1, size: pageSize, status: invoiceStatus, courseType,
        search: search || undefined,
      });
      setInvoiceRows(result.content ?? []);
      setPagination((current) => ({ ...current, current: page, pageSize, total: result.totalElements ?? 0 }));
    } catch {
      toast.error('Không tải được danh sách hóa đơn');
    } finally {
      setLoadingInvoices(false);
    }
  }, [invoiceStatus, courseType, search]);

  const loadStats = useCallback(async () => {
    try {
      const result = await tuitionApi.getInvoiceStats();
      setStats({
        total: result.total ?? 0,
        pending: result.pending ?? 0,
        paid: result.paid ?? 0,
        overdue: result.overdue ?? 0,
        cancelled: result.cancelled ?? 0,
      });
    } catch {
      // Giữ nguyên số liệu cũ nếu không tải được thống kê
    }
  }, []);

  const loadUnmatchedPaidInvoices = useCallback(async (page = 1, pageSize = 10) => {
    if (!canReconcileEnrollment) return;
    setLoadingUnmatchedPaid(true);
    try {
      const result = await tuitionApi.getPaidInvoicesWithoutEnrollment({
        page: page - 1,
        size: pageSize,
        courseType: unmatchedCourseType,
        search: unmatchedSearch || undefined,
      });
      setUnmatchedPaidInvoices(result.content ?? []);
      setUnmatchedPagination((current) => ({
        ...current, current: page, pageSize, total: result.totalElements ?? 0,
      }));
    } catch {
      toast.error('Không tải được danh sách hóa đơn đã thanh toán chưa ghi danh');
    } finally {
      setLoadingUnmatchedPaid(false);
    }
  }, [canReconcileEnrollment, unmatchedCourseType, unmatchedSearch]);

  useEffect(() => {
    void loadInvoices(pagination.current, pagination.pageSize);
  }, [loadInvoices, pagination.current, pagination.pageSize, invoiceNotificationRefreshKey]);

  useEffect(() => { void loadStats(); }, [loadStats]);

  useEffect(() => {
    if (!Number.isFinite(requestedInvoiceId) || requestedInvoiceId <= 0) return;
    let active = true;
    const clearInvoiceTarget = () => {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('invoiceId');
      nextParams.delete('_t');
      setSearchParams(nextParams, { replace: true });
    };
    setDetailLoading(true);
    void tuitionApi.getInvoice(requestedInvoiceId)
      .then((invoice) => {
        if (!active) return;
        setDetailInvoice(invoice);
        setInvoiceStatus(invoice.status);
        setCourseType(invoice.courseType ?? undefined);
        setSearchInput('');
        setSearch('');
        setPagination((current) => ({ ...current, current: 1 }));
        setInvoiceNotificationRefreshKey((current) => current + 1);
        void loadStats();
        clearInvoiceTarget();
      })
      .catch(() => {
        if (active) {
          toast.error('Không tải được hóa đơn từ thông báo');
          clearInvoiceTarget();
        }
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => { active = false; };
  }, [invoiceNotificationRefreshToken, loadStats, requestedInvoiceId, searchParams, setSearchParams]);

  useEffect(() => {
    if (!invoiceNotificationRefreshToken || (Number.isFinite(requestedInvoiceId) && requestedInvoiceId > 0)) return;
    setInvoiceNotificationRefreshKey((current) => current + 1);
    void loadStats();
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('_t');
    setSearchParams(nextParams, { replace: true });
  }, [invoiceNotificationRefreshToken, loadStats, requestedInvoiceId, searchParams, setSearchParams]);

  useEffect(() => {
    void loadUnmatchedPaidInvoices(unmatchedPagination.current, unmatchedPagination.pageSize);
  }, [loadUnmatchedPaidInvoices, unmatchedPagination.current, unmatchedPagination.pageSize]);

  const selectInvoiceStatus = (value?: InvoiceStatus) => {
    setPagination((current) => ({ ...current, current: 1 }));
    setInvoiceStatus(value);
  };

  const openDetails = async (invoice: InvoiceResponse) => {
    setDetailLoading(true);
    setDetailInvoice(invoice);
    try { setDetailInvoice(await tuitionApi.getInvoice(invoice.invoiceId)); }
    catch { toast.error('Không tải được chi tiết hóa đơn'); }
    finally { setDetailLoading(false); }
  };

  const performInvoiceAction = async (values: Record<string, unknown>) => {
    setBusy(true);
    try {
      const effectiveAction = invoiceAction === 'update' ? values.updateAction as InvoiceAction : invoiceAction;
      let successMessage = 'Đã cập nhật hóa đơn thành công';
      if (selectedInvoice && effectiveAction === 'cash') {
        await tuitionApi.confirmCash(selectedInvoice.invoiceId, values.proofUrl as string | undefined);
        successMessage = 'Đã xác nhận thu tiền mặt thành công';
      } else if (selectedInvoice && effectiveAction === 'transfer') {
        await tuitionApi.confirmBankTransfer(selectedInvoice.invoiceId, String(values.transactionReference), values.proofUrl as string | undefined);
        successMessage = 'Đã xác nhận chuyển khoản thành công';
      } else if (selectedInvoice && effectiveAction === 'link') {
        const result = await tuitionApi.sendPaymentLink(selectedInvoice.invoiceId);
        successMessage = `Đã tạo link thanh toán và đang gửi email tới ${result.sentTo}`;
      } else if (selectedInvoice && effectiveAction === 'extend') {
        await tuitionApi.extendDueDate(selectedInvoice.invoiceId, dayjs(values.dueAt as dayjs.ConfigType).format('YYYY-MM-DDTHH:mm:ss'));
      } else if (selectedInvoice && effectiveAction === 'cancel') {
        await tuitionApi.cancelInvoice(selectedInvoice.invoiceId, { reason: String(values.reason) });
      }
      toast.success(successMessage);
      setInvoiceAction(null); setSelectedInvoice(null); invoiceForm.resetFields();
      await loadInvoices(pagination.current, pagination.pageSize);
      await loadStats();
    } catch { toast.error('Thao tác hóa đơn không thành công'); }
    finally { setBusy(false); }
  };

  const showInvoiceAction = (action: Exclude<InvoiceAction, null>, invoice?: InvoiceResponse) => {
    setSelectedInvoice(invoice ?? null); setInvoiceAction(action); invoiceForm.resetFields();
  };

  const exportInvoicePdf = () => {
    if (!detailInvoice || detailInvoice.type !== 'TUITION_PAYMENT') return;
    if (!printTuitionInvoice(detailInvoice)) {
      toast.error('Trình duyệt đã chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi thử lại.');
    }
  };

  const retryEnrollment = async (invoice: InvoiceResponse) => {
    setRetryingInvoiceId(invoice.invoiceId);
    try {
      await tuitionApi.retryPaidInvoiceEnrollment(invoice.invoiceId);
      toast.success(`Đã hoàn tất ghi danh cho hóa đơn ${invoice.invoiceCode}`);
      await loadUnmatchedPaidInvoices(unmatchedPagination.current, unmatchedPagination.pageSize);
      await loadStats();
    } catch (error) {
      showError(error, 'Chưa thể hoàn tất ghi danh. Hãy kiểm tra trạng thái khóa học và thông tin học viên.');
      await loadUnmatchedPaidInvoices(unmatchedPagination.current, unmatchedPagination.pageSize);
    } finally {
      setRetryingInvoiceId(null);
    }
  };

  const invoiceColumns: ColumnsType<InvoiceResponse> = [
    {
      title: 'Mã hóa đơn',
      dataIndex: 'invoiceCode',
      render: (value: string) => <Text strong className="font-mono text-xs">{value}</Text>,
    },
    {
      title: 'Người thanh toán',
      dataIndex: 'ownerName',
      render: (value: string | null, row) => (
        <div>
          <Text strong>{value || row.ownerEmail || `ID ${row.studentId ?? row.leadId ?? 'Chưa có thông tin'}`}</Text>
        </div>
      ),
    },
    {
      title: 'Khóa học',
      dataIndex: 'courseTitle',
      render: (value: string | null, row) => value || `Khóa học #${row.courseId}`,
    },
    {
      title: 'Số tiền',
      dataIndex: 'amount',
      render: moneyText,
    },
    {
      title: 'Phương thức',
      dataIndex: 'paymentMethod',
      render: (value?: string) => (value ? methodLabels[value] ?? value : 'Chưa ghi nhận'),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      align: 'center',
      render: (value: InvoiceStatus, row) => (
        <Tag color={invoiceColor[value]}>
          {row.type === 'REFUND' && value === 'PAID' ? 'Đã hoàn tiền' : statusLabels[value]}
        </Tag>
      ),
    },
    {
      title: 'Thao tác',
      align: 'center',
      width: 90,
      render: (_, row) => (
        <Space size={2}>
          <Tooltip title="Xem chi tiết">
            <Button
              aria-label="Xem chi tiết"
              type="text"
              icon={<EyeOutlined />}
              onClick={() => void openDetails(row)}
            />
          </Tooltip>
          <Tooltip
            title={
              row.status === 'PAID'
                ? 'Hóa đơn đã thanh toán, không thể cập nhật'
                : row.status === 'CANCELLED'
                ? 'Hóa đơn đã hủy, không thể thao tác'
                : 'Cập nhật'
            }
          >
            <Button
              aria-label="Cập nhật"
              type="text"
              icon={<EditOutlined />}
              disabled={row.status === 'PAID' || row.status === 'CANCELLED'}
              onClick={() => showInvoiceAction('update', row)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const unmatchedPaidColumns: ColumnsType<InvoiceResponse> = [
    {
      title: 'Mã hóa đơn', dataIndex: 'invoiceCode',
      render: (value: string) => <Text strong className="font-mono text-xs">{value}</Text>,
    },
    {
      title: 'Học viên / khách hàng', dataIndex: 'ownerName',
      render: (value: string | null, row) => value || row.ownerEmail || `ID ${row.studentId ?? row.leadId ?? 'Chưa có thông tin'}`,
    },
    {
      title: 'Khóa học', dataIndex: 'courseTitle',
      render: (value: string | null, row) => <Space>{value || `Khóa học #${row.courseId}`}<Tag>{row.courseType || '—'}</Tag></Space>,
    },
    { title: 'Số tiền', dataIndex: 'amount', render: moneyText },
    { title: 'Đã thanh toán lúc', dataIndex: 'paidAt', render: dateText },
    {
      title: 'Thao tác', align: 'center', width: 190,
      render: (_: unknown, row: InvoiceResponse) => (
        <Space>
          <Tooltip title="Xem chi tiết hóa đơn">
            <Button aria-label="Xem chi tiết hóa đơn" icon={<EyeOutlined />} onClick={() => void openDetails(row)} />
          </Tooltip>
          <Popconfirm
            title="Thử lại ghi danh cho hóa đơn này?"
            description="Hóa đơn vẫn giữ trạng thái đã thanh toán; thao tác này chỉ tạo ghi danh còn thiếu."
            okText="Thử lại"
            cancelText="Hủy"
            onConfirm={() => void retryEnrollment(row)}
          >
            <Button type="primary" icon={<ReloadOutlined />} loading={retryingInvoiceId === row.invoiceId}>
              Thử ghi danh lại
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const action = invoiceAction as string | null;
  const actionTitle: Record<string, string> = {
    update: 'Cập nhật hóa đơn', cash: 'Xác nhận thu tiền mặt', transfer: 'Xác nhận chuyển khoản',
    extend: 'Gia hạn hóa đơn', cancel: 'Hủy hóa đơn', link: 'Gửi lại link thanh toán',
  };
  const updateOptions = selectedInvoice ? [
    ...(selectedInvoice.type === 'TUITION_PAYMENT' && ['PENDING', 'OVERDUE'].includes(selectedInvoice.status) ? [
      { value: 'cash', label: 'Xác nhận đã thu tiền mặt' }, { value: 'transfer', label: 'Xác nhận đã chuyển khoản' },
      ...(canCancelInvoice && selectedInvoice.courseType === 'OFFLINE'
        && selectedInvoice.paymentMethod === 'BANK_TRANSFER'
        ? [{ value: 'cancel', label: 'Hủy hóa đơn' }]
        : []),
    ] : []),
    ...(selectedInvoice.status === 'PENDING' && selectedInvoice.type === 'TUITION_PAYMENT'
      && selectedInvoice.studentId == null
      ? [{ value: 'link', label: 'Gửi lại link thanh toán' }] : []),
    ...(selectedInvoice.status === 'OVERDUE' ? [{ value: 'extend', label: 'Gia hạn thanh toán' }] : []),
  ] : [];
  const updateAction = Form.useWatch('updateAction', invoiceForm) as InvoiceAction | undefined;

  const handleTableChange = (config: TablePaginationConfig) => setPagination((current) => ({
    ...current, current: config.current ?? 1, pageSize: config.pageSize ?? 10,
  }));

  const invoiceTab = (
    <>
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatsCard
          title="Tổng hóa đơn"
          value={stats.total}
          icon={<FileTextOutlined />}
          color="#2563eb"
          bgColor="#eff6ff"
          active={!invoiceStatus}
          onClick={() => selectInvoiceStatus(undefined)}
          tooltip="Nhấn để xem toàn bộ hóa đơn"
        />
        <StatsCard
          title="Chờ thanh toán"
          value={stats.pending}
          icon={<ClockCircleOutlined />}
          color="#f59e0b"
          bgColor="#fffbeb"
          active={invoiceStatus === 'PENDING'}
          onClick={() => selectInvoiceStatus(invoiceStatus === 'PENDING' ? undefined : 'PENDING')}
          tooltip="Nhấn để lọc hóa đơn chờ thanh toán"
        />
        <StatsCard
          title="Đã thanh toán"
          value={stats.paid}
          icon={<CheckCircleOutlined />}
          color="#10b981"
          bgColor="#ecfdf5"
          active={invoiceStatus === 'PAID'}
          onClick={() => selectInvoiceStatus(invoiceStatus === 'PAID' ? undefined : 'PAID')}
          tooltip="Nhấn để lọc hóa đơn đã thanh toán"
        />
        <StatsCard
          title="Quá hạn"
          value={stats.overdue}
          icon={<ExclamationCircleOutlined />}
          color="#ef4444"
          bgColor="#fef2f2"
          active={invoiceStatus === 'OVERDUE'}
          onClick={() => selectInvoiceStatus(invoiceStatus === 'OVERDUE' ? undefined : 'OVERDUE')}
          tooltip="Nhấn để lọc hóa đơn quá hạn"
        />
        <StatsCard
          title="Đã hủy"
          value={stats.cancelled}
          icon={<StopOutlined />}
          color="#64748b"
          bgColor="#f1f5f9"
          active={invoiceStatus === 'CANCELLED'}
          onClick={() => selectInvoiceStatus(invoiceStatus === 'CANCELLED' ? undefined : 'CANCELLED')}
          tooltip="Nhấn để lọc hóa đơn đã hủy"
        />
      </div>
      <div className="mb-4 flex justify-end">
        <Space wrap>
          <Input.Search allowClear placeholder="Tìm mã thanh toán, học viên, khóa học..." value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)} onSearch={(value) => { setPagination((p) => ({ ...p, current: 1 })); setSearch(value.trim()); }} style={{ width: 320 }} />
          <Select style={{ width: 180 }} value={invoiceStatus ?? ''}
            onChange={(value) => selectInvoiceStatus(value ? (value as InvoiceStatus) : undefined)}
            options={[
              { value: '', label: 'Tất cả trạng thái' },
              ...Object.keys(statusLabels).map((value) => ({ value, label: statusLabels[value as InvoiceStatus] })),
            ]} />
          <Select style={{ width: 190 }} value={courseType ?? ''}
            onChange={(value) => {
              setPagination((p) => ({ ...p, current: 1 }));
              setCourseType(value ? (value as 'ONLINE' | 'OFFLINE') : undefined);
            }}
            options={[
              { value: '', label: 'Tất cả hình thức' },
              { value: 'OFFLINE', label: 'Khóa Offline' },
              { value: 'ONLINE', label: 'Khóa Online' },
            ]} />
          <Button icon={<ReloadOutlined />} onClick={() => { void loadInvoices(pagination.current, pagination.pageSize); void loadStats(); }}>Tải lại</Button>
        </Space>
      </div>
      <Table rowKey="invoiceId" columns={invoiceColumns} dataSource={invoiceRows} loading={loadingInvoices}
        pagination={{ ...pagination, showSizeChanger: true, showTotal: (total) => `Tổng ${total} hóa đơn` }} onChange={handleTableChange} />
    </>
  );

  return (
    <PageContainer>
      <PageHeader title={t('page.tuition.title')} subtitle={t('page.tuition.subtitle')} />
      {invoiceTab}
      {canReconcileEnrollment && (
        <Card
          className="mt-6"
          title="Đối soát hóa đơn đã thanh toán nhưng chưa ghi danh"
          extra={(
            <Space wrap>
              <Input.Search
                allowClear
                placeholder="Tìm mã hóa đơn, người thanh toán, khóa học..."
                value={unmatchedSearchInput}
                onChange={(event) => setUnmatchedSearchInput(event.target.value)}
                onSearch={(value) => {
                  setUnmatchedPagination((current) => ({ ...current, current: 1 }));
                  setUnmatchedSearch(value.trim());
                }}
                style={{ width: 300 }}
              />
              <Select
                allowClear
                placeholder="Tất cả hình thức"
                value={unmatchedCourseType}
                onChange={(value) => {
                  setUnmatchedPagination((current) => ({ ...current, current: 1 }));
                  setUnmatchedCourseType(value);
                }}
                options={[
                  { value: 'ONLINE', label: 'Khóa Online' },
                  { value: 'OFFLINE', label: 'Khóa Offline' },
                ]}
                style={{ width: 170 }}
              />
              <Button
                icon={<ReloadOutlined />}
                onClick={() => void loadUnmatchedPaidInvoices(unmatchedPagination.current, unmatchedPagination.pageSize)}
              >Tải lại</Button>
            </Space>
          )}
        >
          <Alert
            className="mb-4"
            type="info"
            showIcon
            message="Hóa đơn vẫn giữ trạng thái Đã thanh toán."
            description="Hệ thống tự thử lại ghi danh định kỳ. Dùng nút Thử ghi danh lại để yêu cầu xử lý ngay; thao tác an toàn khi bấm lặp. Nếu khóa không còn nhận ghi danh, cần đối soát chuyển khóa hoặc hoàn tiền."
          />
          <Table
            rowKey="invoiceId"
            columns={unmatchedPaidColumns}
            dataSource={unmatchedPaidInvoices}
            loading={loadingUnmatchedPaid}
            pagination={{
              ...unmatchedPagination,
              showSizeChanger: true,
              showTotal: (total) => `Tổng ${total} hóa đơn cần đối soát`,
            }}
            onChange={(next: TablePaginationConfig) => {
              setUnmatchedPagination((current) => ({
                ...current,
                current: next.current ?? 1,
                pageSize: next.pageSize ?? current.pageSize,
              }));
            }}
          />
        </Card>
      )}

      {/* Cập nhật hóa đơn */}
      <Modal title={actionTitle[action ?? ''] ?? 'Cập nhật hóa đơn'} open={invoiceAction !== null} confirmLoading={busy}
        okText={invoiceAction === 'update' && updateAction === 'link' ? 'Gửi lại link' : 'Xác nhận'}
        onCancel={() => { setInvoiceAction(null); setSelectedInvoice(null); }} onOk={() => invoiceAction === 'update' ? (updateAction ? invoiceForm.submit() : toast.error('Vui lòng chọn thao tác cập nhật')) : invoiceForm.submit()} destroyOnClose>
        <Form form={invoiceForm} layout="vertical" onFinish={performInvoiceAction}>
          {invoiceAction === 'update' && <>
            {selectedInvoice && <Descriptions size="small" column={1} className="mb-4"><Descriptions.Item label="Hóa đơn">{selectedInvoice.invoiceCode}</Descriptions.Item><Descriptions.Item label="Học viên">{selectedInvoice.ownerName || selectedInvoice.ownerEmail || 'Chưa có thông tin'}</Descriptions.Item><Descriptions.Item label="Khóa học">{selectedInvoice.courseTitle || `#${selectedInvoice.courseId}`}</Descriptions.Item><Descriptions.Item label="Trạng thái">{statusLabels[selectedInvoice.status]}</Descriptions.Item></Descriptions>}
            <Form.Item name="updateAction" label="Thao tác cập nhật" rules={[{ required: true }]}><Select placeholder="Chọn thao tác" options={updateOptions} /></Form.Item>
            {updateAction === 'extend' && <Form.Item name="dueAt" label="Hạn thanh toán mới" rules={[{ required: true }]}><DatePicker showTime className="w-full" /></Form.Item>}
            {updateAction === 'cancel' && <Form.Item name="reason" label="Lý do hủy" rules={[{ required: true }]}><Input.TextArea rows={3} /></Form.Item>}
            {updateAction === 'cash' && <>
              <Text>Xác nhận hóa đơn <b>{selectedInvoice?.invoiceCode}</b> đã thu đủ tiền mặt?</Text>
              <Form.Item name="proofUrl" label="Ảnh chứng từ (tuỳ chọn)" className="mt-4"><ThumbnailUpload width={260} height={150} /></Form.Item>
            </>}
            {updateAction === 'transfer' && <>
              <Alert type="info" showIcon className="mb-4" message="Chỉ xác nhận sau khi đã đối soát tiền vào tài khoản ngân hàng." />
              <Form.Item name="transactionReference" label="Mã giao dịch ngân hàng" rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập mã giao dịch ngân hàng' }]}>
                <Input />
              </Form.Item>
              <Form.Item name="proofUrl" label="Ảnh chứng từ (tuỳ chọn)"><ThumbnailUpload width={260} height={150} /></Form.Item>
            </>}
            {updateAction === 'link' && <>
              <Alert type="info" showIcon className="mb-4" message="Gửi lại link thanh toán tới email mặc định trên hóa đơn." />
              <Form.Item label="Email nhận link">
                <Input value={selectedInvoice?.ownerEmail || ''} placeholder="Email trên hóa đơn" readOnly />
              </Form.Item>
            </>}
          </>}
        </Form>
      </Modal>

      {/* Chi tiết hóa đơn */}
      <Modal title={`Chi tiết hóa đơn ${detailInvoice?.invoiceCode ?? ''}`} open={!!detailInvoice} footer={<Space><Button onClick={() => setDetailInvoice(null)}>Đóng</Button>{detailInvoice?.type === 'TUITION_PAYMENT' && <Button icon={<FilePdfOutlined />} onClick={exportInvoicePdf}>In / Lưu PDF</Button>}</Space>} onCancel={() => setDetailInvoice(null)} width={760} confirmLoading={detailLoading}>
        {detailInvoice && <Space direction="vertical" size="middle" className="w-full">
          <Descriptions title="Thông tin hóa đơn" bordered size="small" column={2}>
            <Descriptions.Item label="Mã hóa đơn">{detailInvoice.invoiceCode}</Descriptions.Item>
            <Descriptions.Item label="Loại hóa đơn">{detailInvoice.type === 'REFUND' ? 'Hoàn tiền' : 'Học phí'}</Descriptions.Item>
            <Descriptions.Item label="Trạng thái"><Tag color={invoiceColor[detailInvoice.status]}>{detailInvoice.type === 'REFUND' && detailInvoice.status === 'PAID' ? 'Đã hoàn tiền' : statusLabels[detailInvoice.status]}</Tag></Descriptions.Item>
            <Descriptions.Item label="Số tiền">{moneyText(detailInvoice.amount)}</Descriptions.Item>
          </Descriptions>
          <Descriptions title="Người thanh toán" bordered size="small" column={2}>
            <Descriptions.Item label="Họ tên">{detailInvoice.ownerName || 'Chưa có thông tin'}</Descriptions.Item>
            <Descriptions.Item label="Email">{detailInvoice.ownerEmail || 'Chưa có thông tin'}</Descriptions.Item>
            <Descriptions.Item label="Số điện thoại">{detailInvoice.ownerPhone || 'Chưa có thông tin'}</Descriptions.Item>
            {detailInvoice.studentId != null && <Descriptions.Item label="Mã học viên">{detailInvoice.studentId}</Descriptions.Item>}
            {detailInvoice.leadId != null && <Descriptions.Item label="Mã Lead">{detailInvoice.leadId}</Descriptions.Item>}
          </Descriptions>
          <Descriptions title="Khóa học" bordered size="small" column={2}>
            <Descriptions.Item label="Tên khóa học">{detailInvoice.courseTitle || `Khóa học #${detailInvoice.courseId}`}</Descriptions.Item>
            <Descriptions.Item label="Hình thức khóa">{detailInvoice.courseType || 'Chưa cập nhật'}</Descriptions.Item>
          </Descriptions>
          <Descriptions title="Thanh toán" bordered size="small" column={2}>
            <Descriptions.Item label="Phương thức">{detailInvoice.paymentMethod ? methodLabels[detailInvoice.paymentMethod] ?? detailInvoice.paymentMethod : 'Chưa ghi nhận'}</Descriptions.Item>
            <Descriptions.Item label="Hạn thanh toán">{dateText(detailInvoice.dueAt)}</Descriptions.Item>
            <Descriptions.Item label="Ngày tạo hóa đơn">{dateText(detailInvoice.createdAt)}</Descriptions.Item>
            <Descriptions.Item label="Ngày thanh toán">{dateText(detailInvoice.paidAt)}</Descriptions.Item>
            <Descriptions.Item label="Mã giao dịch">{detailInvoice.transactionReference || 'Chưa ghi nhận'}</Descriptions.Item>
            <Descriptions.Item label="Người xác nhận">{detailInvoice.confirmedBy ?? 'Chưa ghi nhận'}</Descriptions.Item>
            <Descriptions.Item label="Người tạo hóa đơn">{detailInvoice.createdBy}</Descriptions.Item>
          </Descriptions>
          {(detailInvoice.originalInvoiceId != null || detailInvoice.reason) && (
            <Descriptions title="Thông tin bổ sung" bordered size="small" column={2}>
              {detailInvoice.originalInvoiceId != null && <Descriptions.Item label="Hóa đơn gốc">{detailInvoice.originalInvoiceCode || detailInvoice.originalInvoiceId}</Descriptions.Item>}
              <Descriptions.Item label="Lý do / ghi chú" span={2}>{detailInvoice.reason || 'Không có ghi chú'}</Descriptions.Item>
            </Descriptions>
          )}
          {detailInvoice.paymentProofUrl && (
            <Descriptions title="Ảnh chứng từ" bordered size="small" column={1}>
              <Descriptions.Item label="Ảnh">
                <Image src={detailInvoice.paymentProofUrl} width={200} />
              </Descriptions.Item>
            </Descriptions>
          )}
        </Space>}
      </Modal>
    </PageContainer>
  );
}
