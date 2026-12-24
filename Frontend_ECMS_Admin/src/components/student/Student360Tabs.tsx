// src/components/student/Student360Tabs.tsx
// Hồ sơ 360° học viên: Lớp học & chuyên cần, Kết quả học tập, Học phí.
// Dữ liệu lấy sẵn từ GET /api/students/{id}/detail (StudentDetail).
import { Alert, Card, Col, Empty, Progress, Row, Space, Statistic, Table, Tag, Typography } from 'antd';
import {
  CalendarOutlined,
  DollarOutlined,
  TrophyOutlined,
  WarningOutlined,
  ReadOutlined,
} from '@ant-design/icons';
import type { TabsProps } from 'antd';
import DateDisplay from '@/components/common/DateDisplay';
import { formatMoney } from '@/utils/format';
import type {
  StudentDetail,
  StudentEnrollmentSummary,
  StudentInvoiceSummary,
  StudentQuizResult,
  StudentCertificate,
} from '@/services/types/student';

const { Text } = Typography;

const ENROLLMENT_STATUS_COLOR: Record<string, string> = {
  ACTIVE: 'green',
  RESERVED: 'gold',
  PENDING: 'gold',
  COMPLETED: 'blue',
  FAILED: 'red',
  CANCELLED: 'default',
  DROPPED: 'default',
};

const INVOICE_STATUS: Record<string, { color: string; label: string }> = {
  PAID: { color: 'green', label: 'Đã thanh toán' },
  PENDING: { color: 'gold', label: 'Chờ thanh toán' },
  OVERDUE: { color: 'red', label: 'Quá hạn' },
  CANCELLED: { color: 'default', label: 'Đã hủy' },
  REFUNDED: { color: 'purple', label: 'Đã hoàn tiền' },
};

const rateColor = (rate: number) => (rate >= 80 ? '#10b981' : rate >= 60 ? '#f59e0b' : '#ef4444');

// ── Tab 1: Lớp học & chuyên cần ────────────────────────────────────
const EnrollmentCard = ({ e }: { e: StudentEnrollmentSummary }) => {
  const rate = Math.round((e.attendanceRate ?? 0) * 10) / 10;
  const upcoming = e.upcomingSessions ?? [];
  return (
    <Card
      size="small"
      style={{
        borderRadius: 10,
        marginBottom: 12,
        border: e.atRisk ? '1px solid #fecaca' : '1px solid #f1f5f9',
        background: e.atRisk ? '#fff7f7' : '#fff',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <Text strong>{e.courseTitle || `Khóa học #${e.courseId}`}</Text>
          <div style={{ marginTop: 4 }}>
            <Space size={4} wrap>
              {e.courseCode && <Tag style={{ fontFamily: 'monospace' }}>{e.courseCode}</Tag>}
              {e.courseType && <Tag color={e.courseType === 'ONLINE' ? 'blue' : 'cyan'}>{e.courseType}</Tag>}
              <Tag color={ENROLLMENT_STATUS_COLOR[e.status] || 'default'}>{e.status}</Tag>
              {e.atRisk && (
                <Tag color="error" icon={<WarningOutlined />}>
                  Nguy cơ nghỉ học
                </Tag>
              )}
            </Space>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <Progress
            type="circle"
            size={56}
            percent={rate}
            strokeColor={rateColor(rate)}
            format={(p) => `${p}%`}
          />
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Chuyên cần</div>
        </div>
      </div>

      <Row gutter={8} style={{ marginTop: 10 }}>
        <Col span={6}><Statistic title="Đã điểm danh" value={e.totalMarkedSessions} valueStyle={{ fontSize: 16 }} /></Col>
        <Col span={6}><Statistic title="Có mặt" value={e.presentCount} valueStyle={{ fontSize: 16, color: '#10b981' }} /></Col>
        <Col span={6}><Statistic title="Vắng" value={e.absentCount} valueStyle={{ fontSize: 16, color: '#ef4444' }} /></Col>
        <Col span={6}><Statistic title="Có phép" value={e.excusedCount} valueStyle={{ fontSize: 16, color: '#f59e0b' }} /></Col>
      </Row>
      {e.consecutiveAbsences > 0 && (
        <div style={{ marginTop: 6, fontSize: 12, color: '#b91c1c' }}>
          Đang vắng liên tiếp {e.consecutiveAbsences} buổi
        </div>
      )}

      <div style={{ marginTop: 10 }}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          <CalendarOutlined /> Lịch học sắp tới
        </Text>
        {upcoming.length === 0 ? (
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>Không có buổi học sắp tới</div>
        ) : (
          <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 12.5 }}>
            {upcoming.map((s) => (
              <li key={s.sessionId}>
                <b>Buổi {s.sessionNumber ?? '—'}</b>
                {s.title ? ` · ${s.title}` : ''} — <DateDisplay value={s.startTime} format="long" />
                {s.roomName ? ` · Phòng ${s.roomName}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
};

const EnrollmentsTab = ({ detail }: { detail: StudentDetail }) => {
  const list = detail.enrollments ?? [];
  if (list.length === 0) return <Empty description="Học viên chưa ghi danh lớp nào" style={{ marginTop: 30 }} />;
  return (
    <div style={{ marginTop: 8 }}>
      {detail.attendanceRisk && (
        <Alert
          type="error"
          showIcon
          icon={<WarningOutlined />}
          style={{ marginBottom: 12, borderRadius: 8 }}
          message="Cảnh báo nguy cơ nghỉ học"
          description={detail.attendanceRiskReason}
        />
      )}
      {list.map((e) => (
        <EnrollmentCard key={e.enrollmentId} e={e} />
      ))}
    </div>
  );
};

// ── Tab 2: Kết quả học tập ─────────────────────────────────────────
const ResultsTab = ({ detail }: { detail: StudentDetail }) => {
  const pt = detail.placementTest;
  const quizzes = detail.quizResults ?? [];
  const certs = detail.certificates ?? [];

  return (
    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card size="small" title="Kiểm tra đầu vào" style={{ borderRadius: 10 }}>
        {pt ? (
          <Space size={[8, 4]} wrap>
            <Tag color="blue">{pt.testStatus || '—'}</Tag>
            <span>Điểm: <b>{pt.testScore ?? '—'}</b></span>
            <span>Trình độ đề xuất: <b>{pt.recommendedLevel || '—'}</b></span>
            {pt.evaluatedAt && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                <DateDisplay value={pt.evaluatedAt} format="long" />
              </Text>
            )}
            {pt.notes && <div style={{ width: '100%', fontSize: 12.5, color: '#475569' }}>{pt.notes}</div>}
          </Space>
        ) : (
          <Text type="secondary">Chưa có kết quả kiểm tra đầu vào</Text>
        )}
      </Card>

      <Card size="small" title={`Bài kiểm tra (${quizzes.length})`} style={{ borderRadius: 10 }} styles={{ body: { padding: 0 } }}>
        <Table<StudentQuizResult>
          size="small"
          rowKey="attemptId"
          dataSource={quizzes}
          pagination={quizzes.length > 5 ? { pageSize: 5, size: 'small' } : false}
          locale={{ emptyText: 'Chưa có bài kiểm tra nào' }}
          columns={[
            {
              title: 'Bài kiểm tra',
              key: 'quiz',
              render: (_, r) => (
                <div>
                  <div style={{ fontWeight: 500 }}>{r.quizTitle}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{r.courseTitle}</div>
                </div>
              ),
            },
            {
              title: 'Điểm',
              key: 'score',
              width: 90,
              render: (_, r) => `${r.score ?? '—'}/${r.maxScore ?? '—'}`,
            },
            {
              title: 'Kết quả',
              dataIndex: 'isPassed',
              width: 90,
              render: (v?: boolean) =>
                v == null ? '—' : v ? <Tag color="green">Đạt</Tag> : <Tag color="red">Chưa đạt</Tag>,
            },
            {
              title: 'Nộp lúc',
              dataIndex: 'submittedAt',
              width: 110,
              render: (v?: string) => <DateDisplay value={v} />,
            },
          ]}
        />
      </Card>

      <Card size="small" title={<span><TrophyOutlined /> Chứng chỉ / Bảng điểm ({certs.length})</span>} style={{ borderRadius: 10 }} styles={{ body: { padding: 0 } }}>
        <Table<StudentCertificate>
          size="small"
          rowKey="id"
          dataSource={certs}
          pagination={false}
          locale={{ emptyText: 'Chưa được cấp chứng chỉ / bảng điểm' }}
          columns={[
            {
              title: 'Số hiệu',
              key: 'no',
              render: (_, r) => (
                <div>
                  <div style={{ fontFamily: 'monospace', fontWeight: 600 }}>{r.documentNo || `#${r.id}`}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{r.courseTitle}</div>
                </div>
              ),
            },
            { title: 'Loại', dataIndex: 'documentKind', width: 110, render: (v?: string) => <Tag>{v || '—'}</Tag> },
            {
              title: 'Kết quả',
              key: 'result',
              width: 110,
              render: (_, r) => [r.cefrLevel, r.overallResult].filter(Boolean).join(' · ') || '—',
            },
            {
              title: 'Ngày cấp',
              dataIndex: 'issuedAt',
              width: 100,
              render: (v?: string) => <DateDisplay value={v} />,
            },
            {
              title: '',
              key: 'pdf',
              width: 50,
              render: (_, r) =>
                r.pdfUrl ? (
                  <a href={r.pdfUrl} target="_blank" rel="noreferrer">
                    PDF
                  </a>
                ) : null,
            },
          ]}
        />
      </Card>
    </div>
  );
};

// ── Tab 3: Học phí & công nợ ───────────────────────────────────────
const TuitionTab = ({ detail }: { detail: StudentDetail }) => {
  const invoices = detail.invoices ?? [];
  return (
    <div style={{ marginTop: 8 }}>
      <Row gutter={12} style={{ marginBottom: 12 }}>
        <Col span={12}>
          <Card size="small" style={{ borderRadius: 10, background: '#ecfdf5', border: 'none' }}>
            <Statistic
              title="Đã thanh toán"
              value={formatMoney(detail.totalPaidAmount ?? 0, false)}
              valueStyle={{ color: '#059669', fontSize: 18 }}
            />
          </Card>
        </Col>
        <Col span={12}>
          <Card size="small" style={{ borderRadius: 10, background: '#fff7ed', border: 'none' }}>
            <Statistic
              title="Công nợ (chờ / quá hạn)"
              value={formatMoney(detail.totalPendingAmount ?? 0, false)}
              valueStyle={{ color: '#ea580c', fontSize: 18 }}
            />
          </Card>
        </Col>
      </Row>
      <Table<StudentInvoiceSummary>
        size="small"
        rowKey="id"
        dataSource={invoices}
        pagination={invoices.length > 8 ? { pageSize: 8, size: 'small' } : false}
        locale={{ emptyText: 'Chưa có hóa đơn' }}
        columns={[
          {
            title: 'Hóa đơn',
            key: 'code',
            render: (_, r) => (
              <div>
                <div style={{ fontFamily: 'monospace', fontWeight: 600 }}>{r.invoiceCode || `#${r.id}`}</div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>{r.courseTitle}</div>
              </div>
            ),
          },
          {
            title: 'Số tiền',
            dataIndex: 'amount',
            width: 120,
            align: 'right',
            render: (v?: number) => <b>{formatMoney(v ?? 0, false)}</b>,
          },
          {
            title: 'Trạng thái',
            dataIndex: 'status',
            width: 120,
            render: (s: string) => {
              const m = INVOICE_STATUS[s] || { color: 'default', label: s };
              return <Tag color={m.color}>{m.label}</Tag>;
            },
          },
          {
            title: 'Hạn / Ngày TT',
            key: 'date',
            width: 110,
            render: (_, r) => <DateDisplay value={r.paidAt || r.dueAt || r.createdAt} />,
          },
        ]}
      />
    </div>
  );
};

/** Trả về các tab hồ sơ 360° để chèn vào Tabs của Drawer chi tiết học viên. */
export const buildStudent360TabItems = (detail: StudentDetail): NonNullable<TabsProps['items']> => [
  {
    key: 'classes',
    label: (
      <span>
        <ReadOutlined /> Lớp học & chuyên cần ({detail.enrollments?.length || 0})
        {detail.attendanceRisk && <WarningOutlined style={{ color: '#ef4444', marginLeft: 4 }} />}
      </span>
    ),
    children: <EnrollmentsTab detail={detail} />,
  },
  {
    key: 'results',
    label: (
      <span>
        <TrophyOutlined /> Kết quả học tập
      </span>
    ),
    children: <ResultsTab detail={detail} />,
  },
  {
    key: 'tuition',
    label: (
      <span>
        <DollarOutlined /> Học phí
      </span>
    ),
    children: <TuitionTab detail={detail} />,
  },
];
