import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Alert, Button, Space, Table, Tag, Tooltip, Typography } from 'antd';
import { FilePdfOutlined, CreditCardOutlined, CheckCircleOutlined } from '@ant-design/icons';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import { LAST_ONLINE_PAYMENT_INVOICE_KEY, tuitionApi } from '@/services/api/tuition';
import type { InvoiceResponse } from '@/services/types/tuition';
import { printTuitionInvoice } from '@/utils/printTuitionInvoice';

const invoiceColors = { PENDING: 'gold', PAID: 'green', OVERDUE: 'red', CANCELLED: 'default' } as const;
const statusLabels = {
  PENDING: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
  OVERDUE: 'Quá hạn',
  CANCELLED: 'Đã hủy',
} as const;
const paymentMethodLabels = { CASH: 'Tiền mặt', BANK_TRANSFER: 'Chuyển khoản' } as const;
const { Text } = Typography;

export default function TuitionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const requestedInvoiceId = Number(searchParams.get('invoiceId'));
  const notificationRefreshToken = searchParams.get('_t');
  const [invoices, setInvoices] = useState<InvoiceResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingInvoiceId, setPayingInvoiceId] = useState<number | null>(null);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [notificationRefreshKey, setNotificationRefreshKey] = useState(0);
  const skipNextInvoiceReloadRef = useRef(false);

  const loadInvoices = useCallback(async (page = pagination.current, pageSize = pagination.pageSize) => {
    setLoading(true);
    try {
      const result = await tuitionApi.myInvoices({ page: page - 1, size: pageSize });
      setInvoices(result.content ?? []);
      setPagination((current) => ({ ...current, current: page, pageSize, total: result.totalElements ?? 0 }));
    }
    catch { toast.error('Không tải được hóa đơn'); }
    finally { setLoading(false); }
  }, [pagination.current, pagination.pageSize]);

  useEffect(() => {
    if (Number.isFinite(requestedInvoiceId) && requestedInvoiceId > 0) return;
    if (skipNextInvoiceReloadRef.current) {
      skipNextInvoiceReloadRef.current = false;
      return;
    }
    void loadInvoices();
  }, [loadInvoices, notificationRefreshKey, requestedInvoiceId]);

  useEffect(() => {
    if (!Number.isFinite(requestedInvoiceId) || requestedInvoiceId <= 0) return;
    let active = true;
    const clearInvoiceTarget = () => {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('invoiceId');
      nextParams.delete('_t');
      setSearchParams(nextParams, { replace: true });
    };
    setLoading(true);
    void Promise.all([
      tuitionApi.getInvoice(requestedInvoiceId),
      tuitionApi.myInvoices({ page: 0, size: pagination.pageSize }),
    ]).then(([invoice, result]) => {
      if (!active) return;
      const latestInvoices = result.content ?? [];
      setInvoices([
        invoice,
        ...latestInvoices.filter((item) => item.invoiceId !== invoice.invoiceId),
      ].slice(0, pagination.pageSize));
      setPagination((current) => ({ ...current, current: 1, total: result.totalElements ?? 0 }));
      skipNextInvoiceReloadRef.current = true;
      clearInvoiceTarget();
    }).catch(() => {
      if (active) {
        toast.error('Không tải được hóa đơn từ thông báo');
        clearInvoiceTarget();
      }
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [notificationRefreshToken, pagination.pageSize, requestedInvoiceId, searchParams, setSearchParams]);

  useEffect(() => {
    if (!notificationRefreshToken || (Number.isFinite(requestedInvoiceId) && requestedInvoiceId > 0)) return;
    setNotificationRefreshKey((current) => current + 1);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('_t');
    setSearchParams(nextParams, { replace: true });
  }, [notificationRefreshToken, requestedInvoiceId, searchParams, setSearchParams]);

  useEffect(() => {
    const responseCode = searchParams.get('vnp_ResponseCode');
    if (responseCode === '00') {
      toast.success('Thanh toán VNPAY thành công! Khóa học của bạn đã được kích hoạt.');
    } else if (responseCode && responseCode !== '00') {
      toast.error('Giao dịch thanh toán chưa thành công hoặc đã bị hủy.');
    }
  }, [searchParams]);

  const payInvoice = async (row: InvoiceResponse) => {
    if (row.status === 'OVERDUE') {
      navigate(`/checkout/${row.courseId}`);
      return;
    }
    const paymentTab = window.open('about:blank', '_blank');
    if (!paymentTab) {
      toast.error('Trình duyệt đã chặn tab thanh toán. Hãy cho phép cửa sổ bật lên rồi thử lại.');
      return;
    }
    paymentTab.opener = null;
    setPayingInvoiceId(row.invoiceId);
    try {
      try { sessionStorage.setItem(LAST_ONLINE_PAYMENT_INVOICE_KEY, String(row.invoiceId)); } catch { /* optional */ }
      const paymentUrl = await tuitionApi.createVnpayPayment(row.invoiceId);
      paymentTab.location.href = paymentUrl;
    } catch (e) {
      paymentTab.close();
      toast.error((e as Error).message || 'Không tạo được liên kết thanh toán. Vui lòng thử lại.');
    } finally {
      setPayingInvoiceId(null);
    }
  };

  const invoiceColumns: ColumnsType<InvoiceResponse> = [
    { title: 'Mã chứng từ', dataIndex: 'invoiceCode', render: (value: string, row: InvoiceResponse) => <Space direction="vertical" size={0}>
      <Text strong>{value}</Text>
      {row.type === 'REFUND' && row.originalInvoiceCode && <Text type="secondary">Hoàn cho {row.originalInvoiceCode}</Text>}
    </Space> },
    { title: 'Loại', dataIndex: 'type', render: (value: InvoiceResponse['type']) => value === 'REFUND'
      ? <Tag color="volcano">Chứng từ hoàn tiền</Tag>
      : <Tag color="blue">Hóa đơn học phí</Tag> },
    { title: 'Khóa học', dataIndex: 'courseTitle', render: (value: string | null | undefined, row: InvoiceResponse) => value || `#${row.courseId}` },
    { title: 'Số tiền', dataIndex: 'amount', render: (value: number, row: InvoiceResponse) => <Text type={row.type === 'REFUND' ? 'danger' : undefined}>
      {row.type === 'REFUND' ? 'Hoàn ' : ''}{Number(value).toLocaleString('vi-VN')} ₫
    </Text> },
    { title: 'Ngày', dataIndex: 'createdAt', render: (value: string, row: InvoiceResponse) =>
      dayjs(row.type === 'REFUND' ? row.paidAt || value : value).format('DD/MM/YYYY HH:mm') },
    { title: 'Hạn thanh toán', dataIndex: 'dueAt', render: (value?: string) => value ? dayjs(value).format('DD/MM/YYYY HH:mm') : 'Chưa cập nhật' },
    { title: 'Phương thức', dataIndex: 'paymentMethod', render: (value: keyof typeof paymentMethodLabels | null | undefined, row: InvoiceResponse) =>
      value ? `${row.type === 'REFUND' ? 'Hoàn tiền: ' : ''}${paymentMethodLabels[value]}` : 'Chưa ghi nhận' },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (value: keyof typeof invoiceColors, row: InvoiceResponse) => <Space direction="vertical" size={0}>
        <Tag color={row.type === 'REFUND' && value === 'PAID' ? 'volcano' : invoiceColors[value]}>
          {row.type === 'REFUND' && value === 'PAID' ? 'Đã hoàn tiền' : statusLabels[value]}
        </Tag>
        {value === 'CANCELLED' && row.reason && <Text type="secondary" style={{ maxWidth: 190, whiteSpace: 'normal' }}>
          Lý do: {row.reason}
        </Text>}
      </Space>,
    },
    {
      title: 'Thao tác',
      key: 'action',
      render: (_: unknown, row: InvoiceResponse) => <Space wrap>
        {row.type === 'TUITION_PAYMENT' && row.status === 'PENDING' && (
          <Button
            type="primary"
            size="small"
            icon={<CreditCardOutlined />}
            loading={payingInvoiceId === row.invoiceId}
            onClick={() => void payInvoice(row)}
            style={{ background: '#10b981', borderColor: '#10b981' }}
          >
            Thanh toán VNPAY
          </Button>
        )}
        {row.type === 'REFUND' && <Text type="secondary">
          Hoàn tiền cho hóa đơn {row.originalInvoiceCode || 'gốc'}
        </Text>}
        {row.type === 'TUITION_PAYMENT' && row.status === 'OVERDUE' && row.courseType === 'ONLINE' && <Button type="primary" size="small"
          onClick={() => void payInvoice(row)}>Tiếp tục thanh toán</Button>}
        {row.type === 'TUITION_PAYMENT' && row.status === 'OVERDUE' && row.courseType === 'OFFLINE' && <Text type="secondary">
          Quá hạn — vui lòng liên hệ trung tâm để được hỗ trợ.
        </Text>}
        {row.type === 'TUITION_PAYMENT' && row.status === 'CANCELLED' && <Tooltip title={row.reason ? `Lý do hủy: ${row.reason}` : 'Hóa đơn đã bị hủy, vui lòng liên hệ trung tâm nếu cần hỗ trợ.'}>
          <Text type="secondary">Không thể thanh toán</Text>
        </Tooltip>}
        <Button size="small" icon={<FilePdfOutlined />} onClick={() => {
          if (!printTuitionInvoice(row)) toast.error('Trình duyệt đã chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi thử lại.');
        }}>In / Lưu PDF</Button>
      </Space>,
    },
  ];

  const handleTableChange = (config: TablePaginationConfig) => {
    const page = config.current ?? 1;
    const pageSize = config.pageSize ?? pagination.pageSize;
    setPagination((current) => ({ ...current, current: page, pageSize }));
  };

  return <PageContainer>
    <PageHeader title="Học phí" subtitle="Theo dõi hóa đơn học phí và thanh toán trực tuyến." />
    {searchParams.get('vnp_ResponseCode') === '00' && (
      <Alert
        className="mb-4"
        type="success"
        showIcon
        icon={<CheckCircleOutlined />}
        message="Thanh toán thành công! Khóa học trực tuyến của bạn đã được ghi danh tự động. Bạn có thể tìm khóa học trong mục Khóa học."
      />
    )}
    <div className="mb-4 flex justify-end">
      <Button onClick={() => void loadInvoices(pagination.current, pagination.pageSize)}>Tải lại</Button>
    </div>
    <Table rowKey="invoiceId" columns={invoiceColumns} dataSource={invoices} loading={loading}
      pagination={{ ...pagination, showSizeChanger: true, pageSizeOptions: ['10', '20', '50', '100'], showTotal: (total) => `Tổng ${total} hóa đơn` }}
      onChange={handleTableChange} scroll={{ x: 850 }} />
  </PageContainer>;
}
