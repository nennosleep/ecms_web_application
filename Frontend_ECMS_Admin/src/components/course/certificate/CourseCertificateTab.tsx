// src/components/course/certificate/CourseCertificateTab.tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  DeleteOutlined,
  EyeOutlined,
  SendOutlined,
  StopOutlined,
  FilePdfOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

import { enrollmentApi } from '@/services/api/enrollment';
import { requestApi } from '@/services/api/request/requestApi';
import { issuedDocumentApi } from '../../../services/api/certificate/issuedDocumentApi';
import type { EnrollmentResponse } from '@/services/types/enrollment';
import type { RequestResponse } from '@/services/types/request/request';
import type { CourseStatus } from '@/services/types/course/enums';
import type {
  IssuedDocumentResponse,
  IssuedDocumentStatus,
  DocumentKind,
} from '../../../services/types/cetificate/issuedDocument';
import { useAuth } from '@/hooks/useAuth';
import { showError } from '@/utils/errorHelper';

const { Text } = Typography;

const STATUS_META: Record<
  IssuedDocumentStatus,
  { color: string; label: string }
> = {
  DRAFT: { color: 'default', label: 'Bản nháp' },
  PENDING_APPROVAL: { color: 'orange', label: 'Chờ phê duyệt' },
  ISSUED: { color: 'green', label: 'Đã phát hành' },
  REVOKED: { color: 'red', label: 'Đã thu hồi' },
};

interface Props {
  courseId: number;
  certificateTypeId?: number | null;
  courseStatus?: CourseStatus;
  showPreviewAction?: boolean;
  viewOnly?: boolean;
}

const CourseCertificateTab = ({ courseId, certificateTypeId, courseStatus, showPreviewAction = true, viewOnly = false }: Props) => {
  const { isAdmin, hasRole, user } = useAuth();
  const canRevoke = !viewOnly && (isAdmin() || hasRole('ACADEMIC_ADMIN'));
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedCertificateRequestId = Number(searchParams.get('certificateRequestId'));
  const requestedRevokedDocumentId = Number(searchParams.get('revokedDocumentId'));

  const [loading, setLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [actionDocId, setActionDocId] = useState<number | null>(null);

  const [completedEnrollments, setCompletedEnrollments] = useState<EnrollmentResponse[]>([]);
  const [documents, setDocuments] = useState<IssuedDocumentResponse[]>([]);
  const [batchApprovalRequest, setBatchApprovalRequest] = useState<RequestResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<IssuedDocumentStatus | 'ALL'>('ALL');
  const [recallingBatch, setRecallingBatch] = useState(false);

  // Revoke modal state
  const [revokeDoc, setRevokeDoc] = useState<IssuedDocumentResponse | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [enrollPage, docs, approvalRequests] = await Promise.all([
        enrollmentApi.search({
          courseId,
          status: 'COMPLETED',
          page: 0,
          size: 200,
        }),
        issuedDocumentApi.getByCourse(courseId),
        viewOnly ? Promise.resolve(null) : requestApi.search({
          requestType: 'COURSE_CERTIFICATE_APPROVAL',
          status: 'PENDING',
          targetEntityType: 'COURSE',
          targetEntityId: courseId,
          page: 0,
          size: 1,
          sortBy: 'createdAt',
          sortDirection: 'DESC',
        }).catch((err: unknown) => {
          const response = (err as { response?: { status?: number } })?.response;
          if (hasRole('ACADEMIC_ADMIN') && response?.status === 403) return null;
          throw err;
        }),
      ]);
      setCompletedEnrollments(enrollPage.content ?? []);
      setDocuments(docs ?? []);
      setBatchApprovalRequest(approvalRequests?.content?.[0] ?? null);
    } catch (err) {
      showError(err, 'Không tải được dữ liệu danh sách cấp chứng chỉ');
    } finally {
      setLoading(false);
    }
  }, [courseId, viewOnly, hasRole]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (viewOnly || !Number.isFinite(requestedCertificateRequestId) || requestedCertificateRequestId <= 0) return;
    let active = true;
    void requestApi.getById(requestedCertificateRequestId).then(async (request) => {
      if (!active) return;
      setStatusFilter(request.status === 'APPROVED' ? 'ISSUED' : 'DRAFT');
      await loadData();
      if (!active) return;
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('certificateRequestId');
      setSearchParams(nextParams, { replace: true });
    }).catch((err) => {
      if (!active) return;
      showError(err, 'Không tải được kết quả duyệt danh sách chứng chỉ');
      void loadData();
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('certificateRequestId');
      setSearchParams(nextParams, { replace: true });
    });
    return () => { active = false; };
  }, [loadData, requestedCertificateRequestId, searchParams, setSearchParams, viewOnly]);

  useEffect(() => {
    if (!Number.isFinite(requestedRevokedDocumentId) || requestedRevokedDocumentId <= 0) return;
    setStatusFilter('REVOKED');
    void loadData();
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('revokedDocumentId');
    setSearchParams(nextParams, { replace: true });
  }, [loadData, requestedRevokedDocumentId, searchParams, setSearchParams]);

  const passedEnrollments = useMemo(
    () => completedEnrollments.filter((e) => e.completionResult === 'PASSED'),
    [completedEnrollments],
  );

  const expectedKind: DocumentKind = certificateTypeId != null ? 'CERTIFICATE' : 'TRANSCRIPT';
  const targetEnrollments = expectedKind === 'CERTIFICATE' ? passedEnrollments : completedEnrollments;
  const targetEnrollmentIds = useMemo(
    () => new Set(targetEnrollments.map((e) => e.enrollmentId)),
    [targetEnrollments],
  );

  // Chứng chỉ chỉ cấp cho học viên Đạt; bảng điểm được công bố cho mọi học viên đã xét hoàn thành.
  const certificateListDocs = useMemo(
    () => documents.filter(
      (d) => d.documentKind === expectedKind
        && (targetEnrollmentIds.has(d.enrollmentId) || d.status !== 'DRAFT'),
    ),
    [documents, expectedKind, targetEnrollmentIds],
  );

  const draftDocs = useMemo(
    () => certificateListDocs.filter(
      (d) => d.status === 'DRAFT' && targetEnrollmentIds.has(d.enrollmentId),
    ),
    [certificateListDocs, targetEnrollmentIds],
  );

  const pendingDocs = useMemo(
    () => certificateListDocs.filter((d) => d.status === 'PENDING_APPROVAL'),
    [certificateListDocs],
  );

  const issuedDocs = useMemo(
    () => certificateListDocs.filter((d) => d.status === 'ISSUED'),
    [certificateListDocs],
  );

  // Học viên thuộc diện cấp văn bằng nhưng chưa có bản nháp/văn bằng nào trong pipeline.
  const unissuedCount = useMemo(() => {
    if (expectedKind === 'TRANSCRIPT') return draftDocs.length;
    const activeIds = new Set(
      certificateListDocs
        .filter((d) => d.status !== 'REVOKED')
        .map((d) => d.enrollmentId),
    );
    return targetEnrollments.filter((e) => !activeIds.has(e.enrollmentId)).length;
  }, [targetEnrollments, certificateListDocs, expectedKind, draftDocs]);

  const filteredDocuments = useMemo(() => {
    if (statusFilter === 'ALL') return certificateListDocs;
    return certificateListDocs.filter((d) => d.status === statusFilter);
  }, [certificateListDocs, statusFilter]);

  const handleDeleteDraft = async (id: number) => {
    setActionDocId(id);
    try {
      await issuedDocumentApi.deleteDraft(id);
      toast.success('Đã xóa bản nháp');
      await loadData();
    } catch (err) {
      showError(err, 'Không thể xóa bản nháp');
    } finally {
      setActionDocId(null);
    }
  };

  const handleBulkCreateDrafts = async () => {
    setBulkLoading(true);
    try {
      const created = await issuedDocumentApi.issueBulkForCourse(courseId, {
        documentKind: expectedKind,
        asDraft: expectedKind === 'CERTIFICATE',
      });
      toast.success(expectedKind === 'CERTIFICATE'
        ? `Đã chuẩn bị ${created.length} chứng chỉ bản nháp cho học viên Đạt`
        : `Đã công bố ${created.length} bảng điểm cho học viên đã hoàn thành`);
      await loadData();
    } catch (err) {
      showError(err, 'Không thể tạo danh sách cấp chứng chỉ');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleSubmitCourseBatchApproval = async () => {
    setBatchSubmitting(true);
    try {
      await issuedDocumentApi.submitCourseForApproval(courseId);
      toast.success('Đã gửi duyệt danh sách chứng chỉ');
      await loadData();
    } catch (err) {
      showError(err, 'Không thể gửi duyệt danh sách cấp chứng chỉ');
    } finally {
      setBatchSubmitting(false);
    }
  };

  const handleRecallCourseBatchApproval = async () => {
    if (!batchApprovalRequest || batchApprovalRequest.status !== 'PENDING') return;
    setRecallingBatch(true);
    try {
      await requestApi.cancel(batchApprovalRequest.id);
      toast.success('Đã thu hồi yêu cầu duyệt; các bản nháp đã được mở lại');
      await loadData();
    } catch (err) {
      showError(err, 'Không thể thu hồi yêu cầu duyệt');
    } finally {
      setRecallingBatch(false);
    }
  };

  const handlePreviewPdf = async (doc: IssuedDocumentResponse) => {
    setActionDocId(doc.id);
    try {
      const blob = await issuedDocumentApi.previewPdfBlob(doc.id);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      showError(err, 'Không thể xem trước PDF');
    } finally {
      setActionDocId(null);
    }
  };

  const handleDownloadPdf = async (doc: IssuedDocumentResponse) => {
    setActionDocId(doc.id);
    try {
      const blob = await issuedDocumentApi.downloadPdfBlob(doc.id);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      showError(err, 'Không thể tải tệp PDF');
    } finally {
      setActionDocId(null);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeDoc || !revokeReason.trim()) {
      toast.error('Vui lòng nhập lý do thu hồi');
      return;
    }
    setRevoking(true);
    try {
      await issuedDocumentApi.revoke(revokeDoc.id, { reason: revokeReason.trim() });
      toast.success('Đã thu hồi văn bằng');
      setRevokeDoc(null);
      setRevokeReason('');
      await loadData();
    } catch (err) {
      showError(err, 'Không thể thu hồi văn bằng');
    } finally {
      setRevoking(false);
    }
  };

  if (!certificateTypeId && !viewOnly) {
    return (
      <Alert
        type="info"
        showIcon
        message="Chưa gắn loại chứng chỉ"
        description="Khóa học này chưa xét/gắn loại chứng chỉ, nên chưa hiển thị danh sách cấp chứng chỉ ở tab này."
      />
    );
  }

  const isCourseFinished = !courseStatus || courseStatus === 'FINISHED';
  const batchApprovalPending = batchApprovalRequest?.status === 'PENDING';
  const canRecallBatchApproval = batchApprovalPending
    && batchApprovalRequest?.requesterId === user?.accountId;

  const columns: ColumnsType<IssuedDocumentResponse> = [
    {
      title: 'STT',
      key: 'stt',
      width: 56,
      align: 'center',
      render: (_: unknown, __: IssuedDocumentResponse, index: number) => index + 1,
    },
    {
      title: 'Số hiệu',
      dataIndex: 'documentNo',
      width: 175,
      render: (no: string, row) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-800">{no}</div>
          <Tag
            color={row.documentKind === 'CERTIFICATE' ? 'blue' : 'cyan'}
            className="!mt-1 !text-[11px]"
          >
            {row.documentKind === 'CERTIFICATE' ? 'Chứng chỉ' : 'Bảng điểm'}
          </Tag>
        </div>
      ),
    },
    {
      title: 'Học viên',
      render: (_, row) => (
        <div>
          <div className="font-semibold text-slate-800">{row.studentName}</div>
          <Text type="secondary" className="text-xs">
            {row.studentCode} • Ghi danh #{row.enrollmentId}
          </Text>
        </div>
      ),
    },
    {
      title: 'Bảng điểm',
      dataIndex: 'scores',
      render: (scores?: Record<string, unknown>) => {
        const entries = Object.entries(scores ?? {});
        if (!entries.length) return <Text type="secondary">Chưa nhập điểm</Text>;
        return (
          <div className="flex flex-wrap gap-1">
            {entries.map(([k, v]) => (
              <Tag key={k} className="!m-0 text-xs">
                {k}: <strong>{String(v)}</strong>
              </Tag>
            ))}
          </div>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      width: 155,
      render: (status: IssuedDocumentStatus, row) => (
        <div>
          <Tag color={STATUS_META[status]?.color}>{STATUS_META[status]?.label}</Tag>
          {row.status === 'ISSUED' && row.issuedAt && (
            <div className="text-[11px] text-slate-400 mt-0.5">
              {dayjs(row.issuedAt).format('DD/MM/YYYY HH:mm')}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Thao tác',
      fixed: 'right',
      width: 120,
      render: (_, row) => {
        const busy = actionDocId === row.id;
        return (
          <Space size={4}>
            {!viewOnly && row.status === 'DRAFT' && (
              <Popconfirm
                title="Xóa bản nháp này?"
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
                onConfirm={() => void handleDeleteDraft(row.id)}
              >
                <Tooltip title="Xóa bản nháp">
                  <Button size="small" danger icon={<DeleteOutlined />} loading={busy} />
                </Tooltip>
              </Popconfirm>
            )}

            {showPreviewAction && (
              <Tooltip title="Xem trước chứng chỉ (PDF)">
                <Button
                  size="small"
                  icon={<EyeOutlined />}
                  loading={busy}
                  onClick={() => void handlePreviewPdf(row)}
                />
              </Tooltip>
            )}

            {(row.status === 'ISSUED' || row.status === 'REVOKED') && (
              <Tooltip title="Xem / Tải PDF">
                <Button
                  size="small"
                  icon={<FilePdfOutlined />}
                  loading={busy}
                  onClick={() => void handleDownloadPdf(row)}
                />
              </Tooltip>
            )}

            {row.status === 'ISSUED' && canRevoke && (
              <Tooltip title="Thu hồi chứng chỉ">
                <Button
                  size="small"
                  danger
                  icon={<StopOutlined />}
                  onClick={() => {
                    setRevokeDoc(row);
                    setRevokeReason('');
                  }}
                />
              </Tooltip>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      {expectedKind === 'TRANSCRIPT' ? (
        <Alert
          type="info"
          showIcon
          message="Khóa học chỉ cấp bảng điểm"
          description={viewOnly ? 'Danh sách bảng điểm đã công bố cho học viên.' : 'Bảng điểm sẽ tự động được công bố cho học viên sau khi xét hoàn thành.'}
        />
      ) : !isCourseFinished && (
        <Alert
          type="info"
          showIcon
          message="Khóa học chưa kết thúc"
          description="Sau khi khóa học kết thúc, duyệt bảng điểm và xét hoàn thành (Đạt) cho học viên, bạn có thể tạo và gửi duyệt danh sách cấp chứng chỉ tại đây."
        />
      )}

      {expectedKind === 'CERTIFICATE' && isCourseFinished && passedEnrollments.length === 0 && (
        <Alert
          type="warning"
          showIcon
          message="Chưa có học viên nào được xét Hoàn thành (Đạt)"
          description="Vui lòng vào tab Học viên để hoàn tất duyệt bảng điểm và xét kết quả hoàn thành cho học viên trước khi tạo danh sách cấp chứng chỉ."
        />
      )}

      {/* Tóm tắt trạng thái danh sách cấp chứng chỉ */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs">
        <span className="text-slate-600 font-medium mr-1">Tổng hợp:</span>
        {expectedKind === 'CERTIFICATE' ? (
          <>
            <Tag color="blue" className="!m-0">HV Đạt: {passedEnrollments.length}</Tag>
            <Tag color="default" className="!m-0">Bản nháp: {draftDocs.length}</Tag>
            <Tag color="orange" className="!m-0">Chờ duyệt: {pendingDocs.length}</Tag>
            <Tag color="green" className="!m-0">Đã phát hành: {issuedDocs.length}</Tag>
          </>
        ) : (
          <>
            <Tag color="blue" className="!m-0">HV đã hoàn thành: {completedEnrollments.length}</Tag>
            <Tag color="default" className="!m-0">Bảng điểm nháp chờ công bố: {unissuedCount}</Tag>
            <Tag color="green" className="!m-0">Đã công bố: {issuedDocs.length}</Tag>
          </>
        )}
      </div>

      {/* Thanh công cụ */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Space wrap>
          <Select
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
            }}
            style={{ width: 185 }}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'DRAFT', label: 'Bản nháp' },
              { value: 'PENDING_APPROVAL', label: 'Chờ phê duyệt' },
              { value: 'ISSUED', label: 'Đã phát hành' },
              { value: 'REVOKED', label: 'Đã thu hồi' },
            ]}
          />
        </Space>

        <Space wrap>
          {!viewOnly && <Tooltip
            title={expectedKind === 'CERTIFICATE'
              ? !isCourseFinished
                ? 'Chỉ tạo danh sách cấp chứng chỉ sau khi khóa học kết thúc'
                : passedEnrollments.length === 0
                  ? 'Chưa có học viên Đạt để tạo danh sách'
                  : unissuedCount === 0
                    ? 'Tất cả học viên Đạt đã có trong danh sách'
                    : undefined
              : !isCourseFinished
                ? 'Chỉ công bố bảng điểm sau khi khóa học kết thúc'
                : completedEnrollments.length === 0
                  ? 'Chưa có học viên được xét hoàn thành'
                  : unissuedCount === 0
                    ? 'Không có bảng điểm nháp chờ công bố'
                    : undefined}
          >
            <Button
              loading={bulkLoading}
              disabled={!isCourseFinished || targetEnrollments.length === 0 || unissuedCount === 0}
              onClick={() => void handleBulkCreateDrafts()}
            >
              {expectedKind === 'CERTIFICATE'
                ? 'Tạo bản nháp cho học viên Đạt chưa có chứng chỉ'
                : 'Công bố bảng điểm chưa phát hành'}
            </Button>
          </Tooltip>}

          {expectedKind === 'CERTIFICATE' && draftDocs.length > 0 && !batchApprovalPending && (
            <Popconfirm
              title="Gửi duyệt danh sách?"
              description="Admin sẽ duyệt và tự động phát hành PDF cho toàn bộ danh sách."
              okText="Gửi duyệt"
              cancelText="Hủy"
              onConfirm={() => void handleSubmitCourseBatchApproval()}
            >
              <Button
                type="primary"
                icon={<SendOutlined />}
                loading={batchSubmitting}
                disabled={!isCourseFinished}
              >
                Gửi duyệt danh sách
              </Button>
            </Popconfirm>
          )}

          {expectedKind === 'CERTIFICATE' && batchApprovalPending && (
            <Space size={8}>
              <Tag color="orange" className="!m-0">Danh sách đang chờ duyệt</Tag>
              {canRecallBatchApproval && (
                <Popconfirm
                  title="Thu hồi yêu cầu gửi duyệt?"
                  description="Các chứng chỉ sẽ trở về bản nháp để bạn chỉnh sửa và gửi duyệt lại."
                  okText="Thu hồi"
                  cancelText="Giữ yêu cầu"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void handleRecallCourseBatchApproval()}
                >
                  <Button
                    danger
                    icon={<StopOutlined />}
                    loading={recallingBatch}
                  >
                    Thu hồi gửi duyệt
                  </Button>
                </Popconfirm>
              )}
            </Space>
          )}

          <Button icon={<ReloadOutlined />} onClick={() => void loadData()}>
            Tải lại
          </Button>
        </Space>
      </div>

      {/* Bảng danh sách chứng chỉ */}
      <Table
        rowKey="id"
        columns={columns}
        dataSource={filteredDocuments}
        loading={loading}
        pagination={{ pageSize: 15, showSizeChanger: true }}
        scroll={{ x: 880 }}
        locale={{
          emptyText: (
            <Text type="secondary">
              {expectedKind === 'CERTIFICATE'
                ? 'Chưa có chứng chỉ nào trong danh sách cho học viên Đạt của khóa học này.'
                : 'Chưa có bảng điểm nào được công bố cho học viên đã hoàn thành.'}
            </Text>
          ),
        }}
      />

      {/* Modal nhập lý do thu hồi */}
      <Modal
        title={`Thu hồi văn bằng ${revokeDoc?.documentNo ?? ''}`}
        open={Boolean(revokeDoc)}
        confirmLoading={revoking}
        okText="Xác nhận thu hồi"
        okButtonProps={{ danger: true }}
        cancelText="Hủy"
        onCancel={() => setRevokeDoc(null)}
        onOk={() => void handleConfirmRevoke()}
      >
        <div className="space-y-2 pt-1">
          <p className="text-slate-600 text-sm m-0">
            Hành động này sẽ thu hồi chứng chỉ của học viên{' '}
            <strong>{revokeDoc?.studentName}</strong>.
          </p>
          <Input.TextArea
            rows={3}
            placeholder="Nhập lý do thu hồi (bắt buộc)..."
            value={revokeReason}
            onChange={(e) => setRevokeReason(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
};

export default CourseCertificateTab;
