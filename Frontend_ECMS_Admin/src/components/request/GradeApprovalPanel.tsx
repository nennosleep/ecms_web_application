import { useMemo } from 'react';
import { Alert, Descriptions, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { FileProtectOutlined } from '@ant-design/icons';
import type { RequestDetailResponse } from '@/services/types/request/request';

const { Text, Title } = Typography;

interface GradeSnapshot {
  enrollmentId: number;
  studentCode?: string;
  studentName?: string;
  scores?: Record<string, number | string | null>;
  absenceCount?: number;
  totalSessions?: number;
  maxAbsencePercent?: number;
  attendanceEligible?: boolean;
  note?: string | null;
}

interface GradeApprovalPayload {
  courseId?: number;
  courseTitle?: string;
  courseCode?: string;
  submittedAt?: string;
  submittedByName?: string;
  maxCertificateScore?: number;
  maxAbsencePercent?: number;
  totalStudents?: number;
  grades?: GradeSnapshot[];
}

interface Props {
  request: RequestDetailResponse;
}

const SCORE_LABELS: Record<string, string> = {
  listening: 'Listening',
  reading: 'Reading',
  writing: 'Writing',
  speaking: 'Speaking',
  attendance: 'Chuyên cần',
  midterm: 'Giữa kỳ',
  final: 'Cuối kỳ',
  total: 'Điểm thi',
  overall: 'Overall',
};

/**
 * Panel hiển thị chi tiết bảng điểm trong Drawer khi loại yêu cầu là COURSE_GRADE_APPROVAL.
 */
const GradeApprovalPanel = ({ request }: Props) => {
  const submitted = request.payload as GradeApprovalPayload | undefined;
  const published = request.responseData as GradeApprovalPayload | undefined;
  const payload = submitted?.grades?.length ? submitted : published?.grades?.length ? published : submitted ?? published;

  const grades: GradeSnapshot[] = useMemo(
    () => payload?.grades ?? [],
    [payload],
  );

  const title = 'Bảng điểm';

  // Lấy mọi cột điểm đã lưu trong bảng điểm; loại bỏ trường tổng hợp cũ
  // certificateScore vì đây không phải một cột điểm thành phần.
  const scoreKeys = useMemo(() => {
    const keys: string[] = [];
    for (const grade of grades) {
      for (const key of Object.keys(grade.scores ?? {})) {
        if (key !== 'certificateScore' && !keys.includes(key)) keys.push(key);
      }
    }
    return keys;
  }, [grades]);

  const columns: ColumnsType<GradeSnapshot> = [
    {
      title: 'STT',
      key: 'index',
      width: 65,
      align: 'center',
      render: (_value, _row, index) => index + 1,
    },
    {
      title: 'Mã HV',
      dataIndex: 'studentCode',
      width: 120,
      render: (v: string) => (
        <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
          {v || '—'}
        </span>
      ),
    },
    {
      title: 'Học viên',
      dataIndex: 'studentName',
      ellipsis: true,
      render: (v: string) => <Text strong>{v || '—'}</Text>,
    },
    ...scoreKeys.map((key) => ({
      key: `score-${key}`,
      title: SCORE_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1),
      width: 110,
      align: 'center' as const,
      render: (_value: unknown, row: GradeSnapshot) => {
        const score = row.scores?.[key];
        return score == null ? <Text type="secondary">—</Text> : <Tag color="blue">{score}</Tag>;
      },
    })),
  ];

  if (!payload) {
    return (
      <Alert
        type="warning"
        message="Không tìm thấy dữ liệu bảng điểm trong yêu cầu này."
        style={{ marginTop: 16 }}
      />
    );
  }

  return (
    <div style={{ marginTop: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <FileProtectOutlined style={{ color: '#6366f1', fontSize: 18 }} />
        <Title level={5} style={{ margin: 0, color: '#6366f1' }}>
          {title}
        </Title>
      </div>

      <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
        {payload.courseTitle && (
          <Descriptions.Item label="Khóa học" span={2}>
            <Text strong>{payload.courseTitle}</Text>
            {payload.courseCode && (
              <Text type="secondary" className="ml-2 text-xs">
                ({payload.courseCode})
              </Text>
            )}
          </Descriptions.Item>
        )}
        {payload.submittedByName && (
          <Descriptions.Item label="Người gửi duyệt">
            {payload.submittedByName}
          </Descriptions.Item>
        )}
        {payload.submittedAt && (
          <Descriptions.Item label="Gửi lúc">
            {new Date(payload.submittedAt).toLocaleString('vi-VN')}
          </Descriptions.Item>
        )}
      </Descriptions>

      {grades.length > 0 ? (
        <Table<GradeSnapshot>
          rowKey="enrollmentId"
          size="small"
          columns={columns}
          dataSource={grades}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
          locale={{ emptyText: 'Không có dữ liệu điểm.' }}
          scroll={{ x: 'max-content' }}
        />
      ) : (
        <Alert
          type="info"
          message="Chưa có dữ liệu chi tiết bảng điểm."
        />
      )}
    </div>
  );
};

export default GradeApprovalPanel;
