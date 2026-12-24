import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Col, Empty, Row, Space, Statistic, Table, Tag, Typography } from 'antd';
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { ClockCircleOutlined, ExclamationCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import { useTranslation } from '@/hooks/useTranslation';
import { tuitionApi } from '@/services/api/tuition';
import type { FinancialDashboard, InvoiceResponse } from '@/services/types/tuition';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);
const money = (amount: number) => `${Number(amount || 0).toLocaleString('vi-VN')} ₫`;

export default function FinanceOverviewPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [dashboard, setDashboard] = useState<FinancialDashboard>();
  const [recent, setRecent] = useState<InvoiceResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [summary, invoices] = await Promise.all([
        tuitionApi.getFinanceDashboard(),
        tuitionApi.searchInvoices({ type: 'TUITION_PAYMENT', page: 0, size: 8 }),
      ]);
      setDashboard(summary);
      setRecent(invoices.content ?? []);
    } catch { toast.error('Không tải được tổng quan tài chính'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const trend = dashboard?.lastSevenDays ?? [];
  const barData = {
    labels: trend.map((item) => dayjs(item.date).format('DD/MM')),
    datasets: [{ label: 'Doanh thu thuần', data: trend.map((item) => item.revenue), backgroundColor: '#2563eb', borderRadius: 6, maxBarThickness: 48 }],
  };
  const statusColor: Record<string, string> = { PAID: 'green', PENDING: 'gold', OVERDUE: 'red', CANCELLED: 'default' };
  const statusText: Record<string, string> = { PAID: 'Đã thanh toán', PENDING: 'Chờ thanh toán', OVERDUE: 'Quá hạn', CANCELLED: 'Đã hủy' };

  return (
    <PageContainer>
      <PageHeader title={t('page.financeOverview.title')} subtitle={`${t('page.financeOverview.subtitle')} · ${dayjs().format('DD/MM/YYYY')}`} />
      <div className="mb-5 flex justify-end">
        <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load()}>{t('common.refresh')}</Button>
      </div>

      <Typography.Title level={5} className="!mb-3">Doanh thu thực thu</Typography.Title>
      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} sm={12} lg={8}><Card loading={loading}><Statistic title="Hôm nay" value={dashboard?.revenueToday ?? 0} formatter={(v) => money(Number(v))} valueStyle={{ color: '#1677ff' }} /></Card></Col>
        <Col xs={24} sm={12} lg={8}><Card loading={loading}><Statistic title="Tuần này" value={dashboard?.revenueThisWeek ?? 0} formatter={(v) => money(Number(v))} valueStyle={{ color: '#1677ff' }} /></Card></Col>
        <Col xs={24} sm={12} lg={8}><Card loading={loading}><Statistic title="Tháng này" value={dashboard?.revenueThisMonth ?? 0} formatter={(v) => money(Number(v))} valueStyle={{ color: '#1677ff' }} /></Card></Col>
      </Row>

      <Typography.Title level={5} className="!mb-3">Công nợ và hoàn trả</Typography.Title>
      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} sm={12} lg={6}><Card loading={loading}><Statistic title="Tổng công nợ chưa thu" value={dashboard?.totalDebt ?? 0} formatter={(v) => money(Number(v))} valueStyle={{ color: '#d48806' }} /></Card></Col>
        <Col xs={24} sm={12} lg={6}><Card loading={loading}><Statistic title="Chờ thanh toán" value={dashboard?.pendingDebt ?? 0} formatter={(v) => money(Number(v))} prefix={<ClockCircleOutlined />} valueStyle={{ color: '#d48806' }} /><Typography.Text type="secondary">{(dashboard?.pendingInvoiceCount ?? 0).toLocaleString('vi-VN')} hóa đơn</Typography.Text></Card></Col>
        <Col xs={24} sm={12} lg={6}><Card loading={loading}><Statistic title="Quá hạn" value={dashboard?.overdueDebt ?? 0} formatter={(v) => money(Number(v))} prefix={<ExclamationCircleOutlined />} valueStyle={{ color: '#cf1322' }} /><Typography.Text type="secondary">{(dashboard?.overdueInvoiceCount ?? 0).toLocaleString('vi-VN')} hóa đơn</Typography.Text></Card></Col>
        <Col xs={24} sm={12} lg={6}><Card loading={loading}><Statistic title="Tổng tiền đã hoàn" value={dashboard?.totalRefunded ?? 0} formatter={(v) => money(Number(v))} valueStyle={{ color: '#722ed1' }} /><Typography.Text type="secondary">{(dashboard?.refundCount ?? 0).toLocaleString('vi-VN')} chứng từ hoàn</Typography.Text></Card></Col>
      </Row>

      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24}>
          <Card title="Doanh thu thuần · 7 ngày gần nhất" loading={loading}>
            {trend.length ? <Bar data={barData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => money(Number(ctx.raw)) } } }, scales: { y: { beginAtZero: true, ticks: { callback: (value) => `${Number(value).toLocaleString('vi-VN')} ₫` } } } }} height={260} /> : <Empty description="Chưa có dữ liệu doanh thu" />}
          </Card>
        </Col>
      </Row>

      <Card title="Hóa đơn gần đây" extra={<Space><Button onClick={() => navigate('/admin/reports/revenue')}>Báo cáo doanh thu</Button><Button type="primary" onClick={() => navigate('/admin/tuition')}>Quản lý hóa đơn</Button></Space>}>
        <Table<InvoiceResponse> rowKey="invoiceId" loading={loading} pagination={false} dataSource={recent} scroll={{ x: 800 }} columns={[
          { title: 'Mã hóa đơn', dataIndex: 'invoiceCode', render: (v: string) => <Typography.Text strong>{v}</Typography.Text> },
          { title: 'Người thanh toán', dataIndex: 'ownerName', render: (v: string | null, row) => v || row.ownerEmail || 'Chưa có thông tin' },
          { title: 'Khóa học', dataIndex: 'courseTitle', render: (v: string | null) => v || 'Chưa có thông tin' },
          { title: 'Số tiền', dataIndex: 'amount', align: 'right' as const, render: money },
          { title: 'Ngày tạo', dataIndex: 'createdAt', render: (v: string) => dayjs(v).format('DD/MM/YYYY HH:mm') },
          { title: 'Trạng thái', dataIndex: 'status', render: (v: string) => <Tag color={statusColor[v] ?? 'default'}>{statusText[v] ?? v}</Tag> },
        ]} />
      </Card>
    </PageContainer>
  );
}
