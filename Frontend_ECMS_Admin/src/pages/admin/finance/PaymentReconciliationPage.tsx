import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Select, Space, Table, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import type { TablePaginationConfig } from 'antd';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import { useTranslation } from '@/hooks/useTranslation';
import { tuitionApi } from '@/services/api/tuition';
import type { PaymentReconciliationResponse } from '@/services/types/tuition';

const statusText: Record<PaymentReconciliationResponse['processingStatus'], string> = {
  RECEIVED: 'Đã tiếp nhận', PROCESSED: 'Đã xử lý', DUPLICATE: 'Trùng giao dịch',
  INVALID_SIGNATURE: 'Sai chữ ký', ERROR: 'Lỗi xử lý',
};
const statusColor: Record<PaymentReconciliationResponse['processingStatus'], string> = {
  RECEIVED: 'blue', PROCESSED: 'green', DUPLICATE: 'orange', INVALID_SIGNATURE: 'red', ERROR: 'red',
};

export default function PaymentReconciliationPage() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<PaymentReconciliationResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string>();
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 });
  const load = useCallback(async (page = 1, pageSize = 20, selectedStatus = status) => {
    setLoading(true);
    try {
      const result = await tuitionApi.getReconciliation({ page: page - 1, size: pageSize, status: selectedStatus });
      setRows(result.content ?? []);
      setPagination({ current: page, pageSize, total: result.totalElements ?? 0 });
    } catch { toast.error('Không tải được lịch sử đối soát'); }
    finally { setLoading(false); }
  }, [status]);
  useEffect(() => { void load(1, pagination.pageSize); }, [load, pagination.pageSize]);
  const onChange = (p: TablePaginationConfig) => { void load(p.current ?? 1, p.pageSize ?? 20); };
  return (
    <PageContainer>
      <PageHeader title={t('page.reconciliation.title')} subtitle={t('page.reconciliation.subtitle')} />
      <Card extra={<Space><Select allowClear placeholder="Tất cả trạng thái" value={status} onChange={setStatus} style={{ width: 190 }} options={Object.entries(statusText).map(([value, label]) => ({ value, label }))} /><Button icon={<ReloadOutlined />} onClick={() => void load()}>Tải lại</Button></Space>}>
        <Table<PaymentReconciliationResponse> rowKey="id" loading={loading} dataSource={rows} onChange={onChange} pagination={{ current: pagination.current, pageSize: pagination.pageSize, total: pagination.total, showSizeChanger: true }} scroll={{ x: 950 }} columns={[
          { title: 'Thời gian nhận', dataIndex: 'receivedAt', width: 170, render: (v: string) => dayjs(v).format('DD/MM/YYYY HH:mm:ss') },
          { title: 'Cổng thanh toán', dataIndex: 'gateway', width: 130 },
          { title: 'Mã hóa đơn', dataIndex: 'invoiceId', width: 120, render: (v: number | null) => v ? `#${v}` : 'Chưa có hóa đơn' },
          { title: 'Chữ ký', dataIndex: 'signatureValid', width: 110, render: (v: boolean) => <Tag color={v ? 'green' : 'red'}>{v ? 'Hợp lệ' : 'Không hợp lệ'}</Tag> },
          { title: 'Kết quả xử lý', dataIndex: 'processingStatus', width: 160, render: (v: PaymentReconciliationResponse['processingStatus']) => <Tag color={statusColor[v]}>{statusText[v]}</Tag> },
          { title: 'Ghi chú', dataIndex: 'processingNote', render: (v: string | null) => <Typography.Text>{v || 'Không có ghi chú'}</Typography.Text> },
          { title: 'Xử lý lúc', dataIndex: 'processedAt', width: 170, render: (v: string | null) => v ? dayjs(v).format('DD/MM/YYYY HH:mm:ss') : 'Chưa cập nhật' },
        ]} />
      </Card>
    </PageContainer>
  );
}
