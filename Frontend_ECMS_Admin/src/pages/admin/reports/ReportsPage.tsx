import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightOutlined, ReloadOutlined } from '@ant-design/icons';
import { Button, Card, Col, Empty, Progress, Row, Segmented, Select, Space, Spin, Statistic, Table, Tabs, Typography } from 'antd';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import PageContainer from '@/components/common/PageContainer';
import PageHeader from '@/components/common/PageHeader';
import { ROLE } from '@/constants/roles';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import { tuitionApi } from '@/services/api/tuition';
import type { RevenueReport } from '@/services/types/tuition';

type Period = 'MONTH' | 'QUARTER' | 'YEAR';
const money = (value: number) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`;
const methodNames: Record<string, string> = {
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản thủ công / VietQR',
  VNPAY: 'VNPay',
  OTHER: 'Khác',
};
const currentYear = dayjs().year();

export default function ReportsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();
  const isAdmin = user?.roleCode === ROLE.ADMIN;
  const [period, setPeriod] = useState<Period>('MONTH');
  const [year, setYear] = useState(currentYear);
  const [periodIndex, setPeriodIndex] = useState(dayjs().month() + 1);
  const [report, setReport] = useState<RevenueReport>();
  const [loading, setLoading] = useState(false);
  const query = useMemo(() => ({ period, year, periodIndex }), [period, year, periodIndex]);

  const load = async () => {
    setLoading(true);
    try {
      setReport(await tuitionApi.getRevenueReport(query));
    } catch {
      toast.error('Không tải được báo cáo chung');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [query]);

  const changePeriod = (value: string | number) => {
    const next = value as Period;
    setPeriod(next);
    if (next === 'MONTH') setPeriodIndex(dayjs().month() + 1);
    else if (next === 'QUARTER') setPeriodIndex(Math.floor(dayjs().month() / 3) + 1);
    else setPeriodIndex(1);
  };

  const periodOptions = period === 'MONTH'
    ? Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Tháng ${i + 1}` }))
    : period === 'QUARTER'
      ? Array.from({ length: 4 }, (_, i) => ({ value: i + 1, label: `Quý ${i + 1}` }))
      : [{ value: 1, label: `Cả năm ${year}` }];
  const maxCourseRevenue = Math.max(1, ...(report?.topCourses.map((course) => course.netRevenue) ?? []));
  const maxTimelineRevenue = Math.max(1, ...(report?.timeline.map((item) => item.netRevenue) ?? []));
  const maxCategoryRevenue = Math.max(1, ...(report?.categories.map((category) => category.netRevenue) ?? []));

  return (
    <PageContainer>
      <PageHeader title={t('page.reports.title')} subtitle={t('page.reports.subtitle')} />

      <Card className="mb-5">
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={8}>
            <Segmented block value={period} onChange={changePeriod} options={[
              { label: 'Tháng', value: 'MONTH' }, { label: 'Quý', value: 'QUARTER' }, { label: 'Năm', value: 'YEAR' },
            ]} />
          </Col>
          <Col xs={12} md={5}>
            <Select className="w-full" value={year} onChange={setYear}
              options={Array.from({ length: 8 }, (_, i) => currentYear - i).map((y) => ({ value: y, label: `Năm ${y}` }))} />
          </Col>
          <Col xs={12} md={5}>
            <Select className="w-full" value={periodIndex} onChange={setPeriodIndex} options={periodOptions} disabled={period === 'YEAR'} />
          </Col>
          <Col xs={24} md={6}>
            <Space wrap>
              <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load()}>Tải lại</Button>
              {!isAdmin && (
                <Button type="primary" icon={<ArrowRightOutlined />} onClick={() => navigate('/admin/reports/revenue')}>
                  Báo cáo doanh thu
                </Button>
              )}
            </Space>
          </Col>
        </Row>
      </Card>

      {loading && !report ? <Card><Spin tip="Đang tải báo cáo..." /></Card> : report ? (
        <>
          <Typography.Title level={5} className="!mb-3">
            Tóm tắt kỳ báo cáo · {dayjs(report.fromDate).format('DD/MM/YYYY')} – {dayjs(report.toDate).format('DD/MM/YYYY')}
          </Typography.Title>
          <Tabs
            items={[
              ...(!isAdmin ? [
              {
                key: 'all',
                label: 'Tất cả',
                children: (
                  <>
                    <Row gutter={[16, 16]} className="mb-5">
                      <Col xs={24} sm={12} lg={6}><Card loading={loading}><Statistic title="Tổng tiền đã thu" value={report.grossRevenue} formatter={(v) => money(Number(v))} /></Card></Col>
                      <Col xs={24} sm={12} lg={6}><Card loading={loading}><Statistic title="Doanh thu thuần" value={report.netRevenue} formatter={(v) => money(Number(v))} valueStyle={{ color: '#15803d' }} /></Card></Col>
                      <Col xs={24} sm={12} lg={6}><Card loading={loading}><Statistic title="Đã hoàn" value={report.refunds} formatter={(v) => money(Number(v))} valueStyle={{ color: '#cf1322' }} /></Card></Col>
                      <Col xs={24} sm={12} lg={6}><Card loading={loading}><Statistic title="Hóa đơn đã thu" value={report.paymentCount} /></Card></Col>
                    </Row>

                    <Row gutter={[16, 16]}>
                      <Col xs={24} xl={10}>
                        <Card title="Theo phương thức thanh toán" loading={loading}>
                          {report.paymentMethods.length ? report.paymentMethods.map((item) => (
                            <div key={item.method} className="mb-4">
                              <div className="mb-1 flex justify-between">
                                <Typography.Text>{methodNames[item.method] ?? item.method}</Typography.Text>
                                <Typography.Text strong>{money(item.revenue)}</Typography.Text>
                              </div>
                              <Progress percent={Math.round(item.revenue / Math.max(1, report.grossRevenue) * 100)} showInfo={false} />
                              <Typography.Text type="secondary">{item.paymentCount.toLocaleString('vi-VN')} hóa đơn</Typography.Text>
                            </div>
                          )) : <Empty description="Chưa có dữ liệu thanh toán trong kỳ" />}
                        </Card>
                      </Col>
                      <Col xs={24} xl={14}>
                        <Card title="5 khóa học có doanh thu cao nhất" loading={loading}>
                          <Table
                            rowKey="courseId"
                            size="small"
                            pagination={false}
                            dataSource={report.topCourses.slice(0, 5)}
                            locale={{ emptyText: 'Chưa có dữ liệu khóa học trong kỳ' }}
                            columns={[
                              { title: 'Khóa học', dataIndex: 'courseTitle' },
                              { title: 'Doanh thu thuần', dataIndex: 'netRevenue', align: 'right' as const,
                                render: (value: number) => <><div>{money(value)}</div><Progress percent={Math.round(Math.max(0, value) / maxCourseRevenue * 100)} showInfo={false} size="small" /></> },
                            ]}
                          />
                        </Card>
                      </Col>
                    </Row>
                  </>
                ),
              },
              ] : []),
              {
                key: 'revenue',
                label: 'Doanh thu',
                children: (
                  <Row gutter={[16, 16]}>
                    <Col xs={24} xl={14}>
                      <Card title="Xu hướng doanh thu trong kỳ" loading={loading}>
                        {report.timeline.length ? report.timeline.map((item) => (
                          <div key={item.label} className="mb-4">
                            <div className="mb-1 flex justify-between gap-4">
                              <Typography.Text>{period === 'MONTH' ? dayjs(item.label).format('DD/MM') : dayjs(item.label).format('MM/YYYY')}</Typography.Text>
                              <Typography.Text strong>{money(item.netRevenue)}</Typography.Text>
                            </div>
                            <Progress percent={Math.round(Math.max(0, item.netRevenue) / maxTimelineRevenue * 100)} showInfo={false} />
                            <Typography.Text type="secondary">Đã thu {money(item.revenue)} · Hoàn {money(item.refunds)}</Typography.Text>
                          </div>
                        )) : <Empty description="Chưa có doanh thu trong kỳ" />}
                      </Card>
                    </Col>
                    <Col xs={24} xl={10}>
                      <Card title="Doanh thu theo danh mục" loading={loading}>
                        {report.categories.length ? report.categories.map((item) => (
                          <div key={item.categoryId} className="mb-4">
                            <div className="mb-1 flex justify-between gap-4">
                              <Typography.Text>{item.categoryName}</Typography.Text>
                              <Typography.Text strong>{money(item.netRevenue)}</Typography.Text>
                            </div>
                            <Progress percent={Math.round(Math.max(0, item.netRevenue) / maxCategoryRevenue * 100)} showInfo={false} />
                            <Typography.Text type="secondary">{item.paymentCount.toLocaleString('vi-VN')} hóa đơn</Typography.Text>
                          </div>
                        )) : <Empty description="Chưa có dữ liệu danh mục trong kỳ" />}
                      </Card>
                    </Col>
                  </Row>
                ),
              },
            ]}
          />
        </>
      ) : <Card><Empty description="Chưa có dữ liệu báo cáo" /></Card>}
    </PageContainer>
  );
}
