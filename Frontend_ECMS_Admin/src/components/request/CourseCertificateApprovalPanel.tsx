import { useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Progress, Space, Table, Tag, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { EyeOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import type { RequestDetailResponse } from '@/services/types/request/request';
import { courseApi } from '@/services/api/course/courseApi';
import { certificateTypeApi } from '@/services/api/certificate/certificate_type';
import { issuedDocumentApi } from '@/services/api/certificate/issuedDocumentApi';
import { enrollmentApi } from '@/services/api/enrollment';
import { showError } from '@/utils/errorHelper';

const { Text, Title } = Typography;

interface BatchCertItem {
  issuedDocumentId: number;
  documentNo?: string;
  documentKind?: string;
  enrollmentId: number;
  studentCode?: string;
  studentName?: string;
  scores?: Record<string, number | string | null>;
  cefrLevel?: string | null;
  overallResult?: string | null;
}

interface BatchCertPayload {
  courseId?: number;
  courseCode?: string;
  courseTitle?: string;
  certificateTypeName?: string | null;
  cefrMapping?: unknown;
  scoreColumns?: string[];
  scoreTotalKey?: string | null;
  documentKind?: string;
  totalCount?: number;
  items?: BatchCertItem[];
  issuedDocumentIds?: number[];
}

interface Props {
  request: RequestDetailResponse;
}

const TOTAL_SCORE_KEYS = ['certificateScore', 'TOTAL', 'total', 'overall', 'OVERALL'];

const SCORE_LABELS: Record<string, string> = {
  listening: 'Listening',
  reading: 'Reading',
  writing: 'Writing',
  speaking: 'Speaking',
  attendance: 'Chuyên cần',
  midterm: 'Giữa kỳ',
  final: 'Cuối kỳ',
};

const SCORE_SCHEMA_BY_CERTIFICATE_TYPE: Record<string, { columns: string[]; totalKey: string }> = {
  TOEIC_LR: { columns: ['listening', 'reading', 'total'], totalKey: 'total' },
  TOEIC_4S: { columns: ['listening', 'reading', 'speaking', 'writing', 'total'], totalKey: 'total' },
  IELTS_ACAD: { columns: ['listening', 'reading', 'writing', 'speaking', 'overall'], totalKey: 'overall' },
  IELTS_GEN: { columns: ['listening', 'reading', 'writing', 'speaking', 'overall'], totalKey: 'overall' },
  TOEFL_IBT: { columns: ['reading', 'listening', 'speaking', 'writing', 'total'], totalKey: 'total' },
  VSTEP_6B: { columns: ['listening', 'reading', 'writing', 'speaking', 'overall'], totalKey: 'overall' },
  INT_COMPLETION: { columns: ['attendance', 'midterm', 'final', 'overall'], totalKey: 'overall' },
};

const scoreOf = (scores?: Record<string, number | string | null>, preferredKey?: string | null) => {
  if (!scores) return null;
  if (preferredKey && scores[preferredKey] !== undefined && scores[preferredKey] !== null) {
    return scores[preferredKey];
  }
  for (const key of TOTAL_SCORE_KEYS) {
    if (scores[key] !== undefined && scores[key] !== null) return scores[key];
  }
  return null;
};

const numericValue = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

interface CefrRange {
  min: number;
  max: number;
  cefr: string;
}

const normalizeCefrMapping = (mapping: unknown): CefrRange[] => {
  const ranges: CefrRange[] = [];
  const add = (raw: Record<string, unknown>, fallbackCefr?: string) => {
    const min = numericValue(raw.min ?? raw.minScore ?? raw.from);
    const max = numericValue(raw.max ?? raw.maxScore ?? raw.to);
    const cefr = String(raw.cefr ?? raw.cefrLevel ?? raw.level ?? fallbackCefr ?? '').trim().toUpperCase();
    if (min != null && max != null && cefr) ranges.push({ min, max, cefr });
  };

  if (Array.isArray(mapping)) {
    mapping.forEach((row) => {
      if (row && typeof row === 'object') add(row as Record<string, unknown>);
    });
  } else if (mapping && typeof mapping === 'object') {
    Object.entries(mapping as Record<string, unknown>).forEach(([key, value]) => {
      if (value && typeof value === 'object') {
        add(value as Record<string, unknown>, key);
        return;
      }
      if (typeof value === 'string') {
        const match = key.match(/^\s*(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)\s*$/);
        if (match) ranges.push({ min: Number(match[1]), max: Number(match[2]), cefr: value.toUpperCase() });
      }
    });
  }
  return ranges;
};

const resolveCefr = (
  scores: BatchCertItem['scores'],
  mapping: unknown,
  totalKey?: string | null,
): string | null => {
  const total = numericValue(scoreOf(scores, totalKey));
  if (total == null) return null;
  return normalizeCefrMapping(mapping).find((range) => total >= range.min && total <= range.max)?.cefr ?? null;
};

/**
 * Panel hiển thị danh sách chứng chỉ chờ duyệt / đã duyệt cho COURSE_CERTIFICATE_APPROVAL.
 */
const CourseCertificateApprovalPanel = ({ request }: Props) => {
  const submitted = request.payload as BatchCertPayload | undefined;
  const published = request.responseData as BatchCertPayload | undefined;
  const payload = submitted?.items?.length ? submitted : published?.items?.length ? published : submitted ?? published;
  const [fallbackItems, setFallbackItems] = useState<BatchCertItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const items = payload?.items?.length ? payload.items : fallbackItems;
  const courseId = Number(payload?.courseId);
  const [cefrMapping, setCefrMapping] = useState<unknown>(payload?.cefrMapping);
  const [configuredScoreColumns, setConfiguredScoreColumns] = useState<string[]>([]);
  const [configuredScoreTotalKey, setConfiguredScoreTotalKey] = useState<string | null>(null);
  const [previewingId, setPreviewingId] = useState<number | null>(null);
  const [participationByEnrollmentId, setParticipationByEnrollmentId] = useState<Record<number, number>>({});
  const [conductedSessionCount, setConductedSessionCount] = useState<number | null>(null);

  useEffect(() => {
    const ids = submitted?.issuedDocumentIds ?? published?.issuedDocumentIds;
    if (submitted?.items?.length || published?.items?.length || !Array.isArray(ids) || !ids.length) {
      setFallbackItems([]);
      setLoadingItems(false);
      return;
    }
    let active = true;
    setLoadingItems(true);
    void Promise.all(ids.filter((id) => Number.isFinite(id) && id > 0)
      .map((id) => issuedDocumentApi.getById(id)))
      .then((docs) => {
        if (active) setFallbackItems(docs.filter((doc) => !courseId || doc.courseId === courseId).map((doc) => ({
          issuedDocumentId: doc.id, documentNo: doc.documentNo, documentKind: doc.documentKind,
          enrollmentId: doc.enrollmentId, studentCode: doc.studentCode, studentName: doc.studentName,
          scores: doc.scores as BatchCertItem['scores'], cefrLevel: doc.cefrLevel, overallResult: doc.overallResult,
        })));
      }).catch((err) => {
        if (active) showError(err, 'Không tải được danh sách chứng chỉ của yêu cầu');
      }).finally(() => { if (active) setLoadingItems(false); });
    return () => { active = false; };
  }, [request.id, submitted, published, courseId]);

  useEffect(() => {
    if (!Number.isFinite(courseId) || courseId <= 0) return;
    let active = true;
    void enrollmentApi.courseAttendanceMatrix(courseId)
      .then((matrix) => {
        if (!active) return;
        setConductedSessionCount(matrix.conductedSessions);
        setParticipationByEnrollmentId(Object.fromEntries(
          matrix.students.map((student) => [student.enrollmentId, student.summary.present]),
        ));
      })
      .catch(() => {
        // Attendance progress is supplementary; retain the rest of the approval details.
      });
    return () => { active = false; };
  }, [courseId]);

  const handlePreview = async (id: number) => {
    setPreviewingId(id);
    try {
      const blob = await issuedDocumentApi.previewPdfBlob(id);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      showError(err, 'Không thể xem trước chứng chỉ');
    } finally {
      setPreviewingId(null);
    }
  };

  useEffect(() => {
    let active = true;
    if (payload?.cefrMapping) setCefrMapping(payload.cefrMapping);
    if (payload?.scoreColumns?.length) setConfiguredScoreColumns(payload.scoreColumns);
    if (payload?.scoreTotalKey) setConfiguredScoreTotalKey(payload.scoreTotalKey);
    if (payload?.cefrMapping && payload.scoreColumns?.length && payload.scoreTotalKey) {
      return () => { active = false; };
    }
    if (!Number.isFinite(courseId) || courseId <= 0) return () => { active = false; };

    void (async () => {
      try {
        const course = await courseApi.getById(courseId);
        if (course.certificateTypeId) {
          const certificateType = await certificateTypeApi.getById(course.certificateTypeId);
          if (active && !payload?.cefrMapping) setCefrMapping(certificateType.cefrMapping);
        }
        if (active && !payload?.scoreColumns?.length && course.certificateTypeCode) {
          const schema = SCORE_SCHEMA_BY_CERTIFICATE_TYPE[course.certificateTypeCode.toUpperCase()];
          if (schema) {
            setConfiguredScoreColumns(schema.columns);
            setConfiguredScoreTotalKey(schema.totalKey);
          }
        }
      } catch {
        // Keep the CEFR value saved on each document if the configuration cannot be loaded.
      }
    })();

    return () => { active = false; };
  }, [courseId, payload?.cefrMapping]);

  if (!payload) {
    return (
      <Alert
        type="warning"
        message="Không tìm thấy danh sách chứng chỉ trong yêu cầu này."
        style={{ marginTop: 16 }}
      />
    );
  }

  const scoreKeys = [...(payload.scoreColumns?.length ? payload.scoreColumns : configuredScoreColumns)];
  for (const item of items) {
    for (const key of Object.keys(item.scores ?? {})) {
      if (!scoreKeys.includes(key)) scoreKeys.push(key);
    }
  }
  const detailScoreKeys = scoreKeys.filter((key) => !TOTAL_SCORE_KEYS.includes(key));

  const columns: ColumnsType<BatchCertItem> = [
    {
      title: 'STT',
      key: 'index',
      width: 60,
      align: 'center',
      render: (_value, _row, index) => index + 1,
    },
    {
      title: 'Số hiệu',
      dataIndex: 'documentNo',
      width: 150,
      render: (v?: string) => (
        <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
          {v || '—'}
        </span>
      ),
    },
    {
      title: 'Mã HV',
      dataIndex: 'studentCode',
      width: 110,
      render: (v?: string) => v || '—',
    },
    {
      title: 'Học viên',
      dataIndex: 'studentName',
      ellipsis: true,
      render: (v?: string) => <Text strong>{v || '—'}</Text>,
    },
    ...detailScoreKeys.map((key) => ({
      key: `score-${key}`,
      title: SCORE_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1),
      width: 95,
      align: 'center' as const,
      render: (_: unknown, row: BatchCertItem) => {
        const value = row.scores?.[key];
        return value != null ? <Tag color="blue">{value}</Tag> : <Text type="secondary">—</Text>;
      },
    })),
    {
      key: 'exam-score',
      title: (payload.scoreTotalKey ?? configuredScoreTotalKey) === 'overall' ? 'Overall' : 'Điểm thi',
      width: 110,
      align: 'center',
      render: (_, row) => {
        const val = scoreOf(row.scores, payload.scoreTotalKey ?? configuredScoreTotalKey);
        return val != null ? <Tag color="blue">{val}</Tag> : <Text type="secondary">—</Text>;
      },
    },
    {
      title: 'Tiến độ tham gia',
      key: 'participation-progress',
      width: 165,
      render: (_value, row) => {
        const present = participationByEnrollmentId[row.enrollmentId];
        if (present == null || conductedSessionCount == null) return <Text type="secondary">—</Text>;
        const percent = conductedSessionCount > 0
          ? Math.round((present / conductedSessionCount) * 100)
          : 100;
        return (
          <div>
            <div className="flex justify-between gap-2">
              <Text>{present}/{conductedSessionCount} buổi</Text>
              <Text type="secondary">{percent}%</Text>
            </div>
            <Progress percent={percent} size="small" showInfo={false} />
          </div>
        );
      },
    },
    {
      title: 'CEFR / Xếp loại',
      width: 150,
      align: 'center',
      render: (_, row) => {
        const cefr = resolveCefr(row.scores, cefrMapping, payload.scoreTotalKey ?? configuredScoreTotalKey) || row.cefrLevel;
        const result = row.overallResult;
        const resultTag = result === 'PASSED'
          ? <Tag color="success">Đạt</Tag>
          : result === 'FAILED'
            ? <Tag color="error">Không đạt</Tag>
            : result
              ? <Tag>{result}</Tag>
              : <Text type="secondary">—</Text>;
        return (
          <Space size={4} wrap>
            {cefr ? <Tag color="purple">{cefr}</Tag> : null}
            {resultTag}
          </Space>
        );
      },
    },
    {
      title: 'Xem trước',
      key: 'preview',
      width: 100,
      align: 'center',
      render: (_, row) => (
        <Tooltip title="Xem trước chứng chỉ (PDF)">
          <Button
            size="small"
            icon={<EyeOutlined />}
            loading={previewingId === row.issuedDocumentId}
            onClick={() => void handlePreview(row.issuedDocumentId)}
          />
        </Tooltip>
      ),
    },
  ];

  const title =
    request.status === 'APPROVED'
      ? 'Danh sách cấp chứng chỉ đã duyệt & phát hành'
      : request.status === 'PENDING'
        ? 'Danh sách cấp chứng chỉ chờ duyệt'
        : 'Danh sách cấp chứng chỉ';

  return (
    <div style={{ marginTop: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <SafetyCertificateOutlined style={{ color: '#059669', fontSize: 18 }} />
        <Title level={5} style={{ margin: 0, color: '#059669' }}>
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
        {payload.certificateTypeName && (
          <Descriptions.Item label="Loại chứng chỉ">
            <Tag color="geekblue">{payload.certificateTypeName}</Tag>
          </Descriptions.Item>
        )}
        <Descriptions.Item label="Số lượng cấp">
          <Tag color="green">{items.length} học viên</Tag>
        </Descriptions.Item>
      </Descriptions>

      <Table<BatchCertItem>
        loading={loadingItems}
        rowKey="issuedDocumentId"
        size="small"
        columns={columns}
        dataSource={items}
        pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
        locale={{ emptyText: 'Không có chứng chỉ nào trong danh sách.' }}
        scroll={{ x: 'max-content' }}
      />
    </div>
  );
};

export default CourseCertificateApprovalPanel;
