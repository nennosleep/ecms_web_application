import { useEffect, useMemo, useState } from 'react';
import { Button, Card, Col, Empty, Progress, Row, Segmented, Select, Space, Spin, Statistic, Table, Typography } from 'antd';
import { DownloadOutlined, PrinterOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import { useTranslation } from '@/hooks/useTranslation';
import { tuitionApi } from '@/services/api/tuition';
import type { RevenueReport } from '@/services/types/tuition';

const money = (value: number) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`;
const periodNames: Record<string, string> = { MONTH: 'Tháng', QUARTER: 'Quý', YEAR: 'Năm' };
const methodNames: Record<string, string> = { CASH: 'Tiền mặt', BANK_TRANSFER: 'Chuyển khoản thủ công / VietQR', VNPAY: 'VNPay', OTHER: 'Khác' };
const currentYear = dayjs().year();

export default function RevenueReportsPage() {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<'MONTH' | 'QUARTER' | 'YEAR'>('MONTH');
  const [year, setYear] = useState(currentYear);
  const [periodIndex, setPeriodIndex] = useState(dayjs().month() + 1);
  const [report, setReport] = useState<RevenueReport>();
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const query = useMemo(() => ({ period, year, periodIndex }), [period, year, periodIndex]);

  const load = async () => {
    setLoading(true);
    try { setReport(await tuitionApi.getRevenueReport(query)); }
    catch { toast.error('Không tải được báo cáo doanh thu'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [query]);

  const changePeriod = (value: string | number) => {
    const next = value as 'MONTH' | 'QUARTER' | 'YEAR';
    setPeriod(next);
    if (next === 'MONTH') setPeriodIndex(dayjs().month() + 1);
    else if (next === 'QUARTER') setPeriodIndex(Math.floor(dayjs().month() / 3) + 1);
    else setPeriodIndex(1);
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const file = await tuitionApi.exportRevenueReportExcel(query);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bao-cao-doanh-thu-${period.toLowerCase()}-${year}-${periodIndex}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error('Không xuất được file Excel'); }
    finally { setExporting(false); }
  };

  const periodOptions = period === 'MONTH'
    ? Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Tháng ${i + 1}` }))
    : period === 'QUARTER'
      ? Array.from({ length: 4 }, (_, i) => ({ value: i + 1, label: `Quý ${i + 1}` }))
      : [{ value: 1, label: `Cả năm ${year}` }];
  const maxValue = Math.max(1, ...(report?.timeline.map((r) => Math.max(r.revenue, r.refunds)) ?? []));
  const maxCourse = Math.max(1, ...(report?.topCourses.map((r) => Math.max(0, r.netRevenue)) ?? []));
  const maxCategory = Math.max(1, ...(report?.categories.map((r) => Math.max(0, r.netRevenue)) ?? []));

  return (
    <PageContainer>
      <style>{`@media print { .revenue-no-print { display: none !important; } .revenue-print-card { break-inside: avoid; box-shadow: none !important; } @page { size: A4 landscape; margin: 12mm; } }`}</style>
      <div className="revenue-no-print">
        <PageHeader title={t('page.revenueReport.title')} subtitle={t('page.revenueReport.subtitle')} />
        <Card className="mb-5">
          <Row gutter={[16, 16]} align="middle">
            <Col xs={24} md={8}><Segmented block value={period} onChange={changePeriod} options={[
              { label: 'Tháng', value: 'MONTH' }, { label: 'Quý', value: 'QUARTER' }, { label: 'Năm', value: 'YEAR' },
            ]} /></Col>
            <Col xs={12} md={5}><Select className="w-full" value={year} onChange={setYear} options={Array.from({ length: 8 }, (_, i) => currentYear - i).map((y) => ({ value: y, label: `Năm ${y}` }))} /></Col>
            <Col xs={12} md={5}><Select className="w-full" value={periodIndex} onChange={setPeriodIndex} options={periodOptions} disabled={period === 'YEAR'} /></Col>
            <Col xs={24} md={6}>
              <Space wrap>
                <Button icon={<ReloadOutlined />} onClick={() => void load()}>Tải lại</Button>
                <Button icon={<PrinterOutlined />} onClick={() => window.print()}>Xuất PDF</Button>
                <Button type="primary" icon={<DownloadOutlined />} loading={exporting} onClick={() => void exportExcel()}>Xuất Excel</Button>
              </Space>
            </Col>
          </Row>
        </Card>
      </div>

      {loading && !report ? <Card><Spin tip="Đang tải báo cáo..." /></Card> : report ? (
        <div id="revenue-report">
          <div className="mb-4">
            <Typography.Title level={3} className="!mb-1">Báo cáo doanh thu</Typography.Title>
            <Typography.Text type="secondary">{periodNames[period]} {periodIndex} · {dayjs(report.fromDate).format('DD/MM/YYYY')} – {dayjs(report.toDate).format('DD/MM/YYYY')}</Typography.Text>
          </div>
          <Row gutter={[16, 16]} className="mb-5">
            <Col xs={24} sm={12} lg={6}><Card className="revenue-print-card"><Statistic title="Tổng tiền đã thu" value={report.grossRevenue} formatter={(v) => money(Number(v))} /></Card></Col>
            <Col xs={24} sm={12} lg={6}><Card className="revenue-print-card"><Statistic title="Đã hoàn" value={report.refunds} formatter={(v) => money(Number(v))} valueStyle={{ color: '#cf1322' }} /></Card></Col>
            <Col xs={24} sm={12} lg={6}><Card className="revenue-print-card"><Statistic title="Doanh thu thuần" value={report.netRevenue} formatter={(v) => money(Number(v))} valueStyle={{ color: '#15803d' }} /></Card></Col>
            <Col xs={24} sm={12} lg={6}><Card className="revenue-print-card"><Statistic title="Hóa đơn đã thu" value={report.paymentCount} suffix={<Typography.Text type="secondary"> · {report.refundCount} khoản hoàn</Typography.Text>} /></Card></Col>
          </Row>

          <Row gutter={[16, 16]} className="mb-5">
            <Col xs={24} xl={14}>
              <Card title="Doanh thu theo thời gian" className="revenue-print-card" loading={loading}>
                {report.timeline.length ? <div className="space-y-3">{report.timeline.map((item) => (
                  <div key={item.label} className="grid grid-cols-[90px_1fr_150px] items-center gap-3">
                    <Typography.Text>{period === 'MONTH' ? dayjs(item.label).format('DD/MM') : dayjs(item.label).format('MM/YYYY')}</Typography.Text>
                    <div className="h-5 overflow-hidden rounded bg-slate-100"><div className="h-full rounded bg-blue-500" style={{ width: `${Math.max(item.revenue ? 2 : 0, item.revenue / maxValue * 100)}%` }} /></div>
                    <Typography.Text className="text-right">{money(item.netRevenue)}</Typography.Text>
                  </div>
                ))}</div> : <Empty description="Chưa có giao dịch đã thanh toán trong kỳ" />}
              </Card>
            </Col>
            <Col xs={24} xl={10}>
              <Card title="Theo phương thức thanh toán" className="revenue-print-card" loading={loading}>
                <Typography.Paragraph type="secondary" className="text-xs">VietQR hiện được gộp với chuyển khoản vì hệ thống chưa lưu riêng định danh phương thức này.</Typography.Paragraph>
                {report.paymentMethods.length ? report.paymentMethods.map((item) => (
                  <div key={item.method} className="mb-4">
                    <div className="mb-1 flex justify-between"><Typography.Text>{methodNames[item.method] ?? item.method}</Typography.Text><Typography.Text strong>{money(item.revenue)}</Typography.Text></div>
                    <Progress percent={Math.round(item.revenue / Math.max(1, report.grossRevenue) * 100)} showInfo={false} />
                    <Typography.Text type="secondary">{item.paymentCount.toLocaleString('vi-VN')} hóa đơn</Typography.Text>
                  </div>
                )) : <Empty description="Chưa có dữ liệu" />}
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]}>
            <Col xs={24} xl={14}>
              <Card title="Khóa học có doanh thu cao nhất" className="revenue-print-card" loading={loading}>
                <Table rowKey="courseId" size="small" pagination={false} dataSource={report.topCourses} locale={{ emptyText: 'Chưa có dữ liệu' }} columns={[
                  { title: 'Khóa học', dataIndex: 'courseTitle' },
                  { title: 'Danh mục', dataIndex: 'categoryName' },
                  { title: 'Số hóa đơn', dataIndex: 'paymentCount', align: 'right' as const },
                  { title: 'Doanh thu thuần', dataIndex: 'netRevenue', align: 'right' as const, render: (v: number) => <><div>{money(v)}</div><Progress percent={Math.round(Math.max(0, v) / maxCourse * 100)} showInfo={false} size="small" /></> },
                ]} />
              </Card>
            </Col>
            <Col xs={24} xl={10}>
              <Card title="Doanh thu theo danh mục" className="revenue-print-card" loading={loading}>
                <Table rowKey="categoryId" size="small" pagination={false} dataSource={report.categories} locale={{ emptyText: 'Chưa có dữ liệu' }} columns={[
                  { title: 'Danh mục', dataIndex: 'categoryName' },
                  { title: 'Số hóa đơn', dataIndex: 'paymentCount', align: 'right' as const },
                  { title: 'Doanh thu thuần', dataIndex: 'netRevenue', align: 'right' as const, render: (v: number) => <><div>{money(v)}</div><Progress percent={Math.round(Math.max(0, v) / maxCategory * 100)} showInfo={false} size="small" /></> },
                ]} />
              </Card>
            </Col>
          </Row>
        </div>
      ) : null}
    </PageContainer>
  );
}
