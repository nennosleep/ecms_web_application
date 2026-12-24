import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Descriptions, Drawer, Space, Tag, Timeline, Typography } from 'antd';
import { ExportOutlined } from '@ant-design/icons';
import { useTranslation } from '@/hooks/useTranslation';
import { getRequestDisplayTitle, getRequestTypeLabel } from '@/services/types/request/request';
import type { RequestDetailResponse } from '@/services/types/request/request';
import DateDisplay from '@/components/common/DateDisplay';
import RequestStatusTag from '@/components/request/RequestStatusTag';
import CourseConflictAlert from '@/components/request/CourseConflictAlert';
import RequestReviewActions from '@/components/request/RequestReviewActions';
import GradeApprovalPanel from '@/components/request/GradeApprovalPanel';
import CourseCertificateApprovalPanel from '@/components/request/CourseCertificateApprovalPanel';
import ReopenGradeSheetAction from '@/components/request/ReopenGradeSheetAction';
import { tuitionApi } from '@/services/api/tuition';

interface Props {
  open: boolean;
  request: RequestDetailResponse | null;
  onClose: () => void;
  onRefresh: () => void;
  onReviewed: (request: RequestDetailResponse) => void;
}

const resolveCourseId = (request: RequestDetailResponse): number | null => {
  if (
    request.targetEntityId &&
    (request.targetEntityType === 'COURSE' ||
      String(request.requestType).startsWith('COURSE_'))
  ) {
    return Number(request.targetEntityId);
  }

  const payload = (request as { payload?: Record<string, unknown> }).payload;
  const payloadCourseId = payload?.courseId;
  if (payloadCourseId && !Number.isNaN(Number(payloadCourseId))) {
    return Number(payloadCourseId);
  }

  return null;
};

const displayActorName = (name?: string | null): string | null => {
  if (!name) return name ?? null;
  return name.trim().toLowerCase() === 'quản trị viên' ? 'Admin' : name;
};

const RequestDetailDrawer = ({ open, request, onClose, onRefresh, onReviewed }: Props) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [hasConflict, setHasConflict] = useState(false);
  const [originalInvoiceAmount, setOriginalInvoiceAmount] = useState<number | null>(null);
  const [loadingOriginalInvoiceAmount, setLoadingOriginalInvoiceAmount] = useState(false);

  useEffect(() => {
    if (!open || request?.requestType !== 'INVOICE_REFUND' || !request.targetEntityId) {
      setOriginalInvoiceAmount(null);
      setLoadingOriginalInvoiceAmount(false);
      return;
    }

    let active = true;
    setOriginalInvoiceAmount(null);
    setLoadingOriginalInvoiceAmount(true);
    void tuitionApi.getInvoice(Number(request.targetEntityId))
      .then((invoice) => {
        if (active) setOriginalInvoiceAmount(Number(invoice.amount));
      })
      .catch(() => {
        if (active) setOriginalInvoiceAmount(null);
      })
      .finally(() => {
        if (active) setLoadingOriginalInvoiceAmount(false);
      });
    return () => { active = false; };
  }, [open, request?.id, request?.requestType, request?.targetEntityId]);

  if (!request) return null;

  const courseId = resolveCourseId(request);
  const displayTitle = getRequestDisplayTitle(request.requestType as string, request.title);
  const displayDescription = request.requestType === 'COURSE_GRADE_APPROVAL'
    ? request.description?.replace(/bảng điểm chứng chỉ/gi, 'bảng điểm')
    : request.description;
  const refundAmountValue = request.payload?.amount;
  const requestedRefundAmount = refundAmountValue == null || refundAmountValue === ''
    ? null
    : Number(refundAmountValue);

  const handleGoToCourseDetail = () => {
    if (!courseId) return;
    onClose();
    navigate(`/admin/courses/${courseId}`);
  };

  return (
    <Drawer
      title={
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span>
            {t('request.detail.title', 'Chi tiết yêu cầu')} —{' '}
            {request.requestCode}
          </span>
          <Space size={8}>
            {courseId && (
              <Button
                size="small"
                type="primary"
                ghost
                icon={<ExportOutlined />}
                onClick={handleGoToCourseDetail}
              >
                Xem khóa học
              </Button>
            )}
            <RequestStatusTag status={request.status} />
          </Space>
        </div>
      }
      open={open}
      onClose={onClose}
      width={720}
      destroyOnClose
    >
      <Descriptions
        title={t('request.detail.basicInfo', 'Thông tin cơ bản')}
        bordered
        column={1}
        size="small"
      >
        <Descriptions.Item label={t('request.detail.requestCode', 'Mã yêu cầu')}>
          <Typography.Text code>{request.requestCode}</Typography.Text>
        </Descriptions.Item>

        <Descriptions.Item label={t('request.detail.requestType', 'Loại yêu cầu')}>
          <Tag color="blue">
            {getRequestTypeLabel(request.requestType as string)}
          </Tag>
        </Descriptions.Item>

        <Descriptions.Item label={t('request.detail.requester', 'Người gửi')}>
          {request.requesterName || `#${request.requesterId}`}
        </Descriptions.Item>

        {request.requestType === 'INVOICE_REFUND' && (
          <Descriptions.Item label="Số tiền gốc">
            {loadingOriginalInvoiceAmount
              ? 'Đang tải…'
              : originalInvoiceAmount !== null && Number.isFinite(originalInvoiceAmount)
                ? `${originalInvoiceAmount.toLocaleString('vi-VN')} ₫`
                : 'Chưa có thông tin'}
          </Descriptions.Item>
        )}

        {request.requestType === 'INVOICE_REFUND' && (
          <Descriptions.Item label="Số tiền muốn hoàn">
            {requestedRefundAmount !== null && Number.isFinite(requestedRefundAmount)
              ? `${requestedRefundAmount.toLocaleString('vi-VN')} ₫`
              : 'Chưa có thông tin'}
          </Descriptions.Item>
        )}

        <Descriptions.Item label={t('request.detail.target', 'Đối tượng áp dụng')}>
          {courseId ? (
            <Typography.Link onClick={handleGoToCourseDetail}>
              <Space size={6}>
                <span>
                  {request.targetEntityType || 'COURSE'} #{courseId}
                </span>
                <ExportOutlined style={{ fontSize: 12 }} />
              </Space>
            </Typography.Link>
          ) : (
            <>
              {request.targetEntityType}
              {request.targetEntityId ? ` #${request.targetEntityId}` : ''}
            </>
          )}
        </Descriptions.Item>

        <Descriptions.Item label={t('request.detail.titleField', 'Tiêu đề')}>
          {courseId ? (
            <Typography.Link strong onClick={handleGoToCourseDetail}>
              {displayTitle}
            </Typography.Link>
          ) : (
            displayTitle
          )}
        </Descriptions.Item>

        {displayDescription && (
          <Descriptions.Item label={t('request.detail.description', 'Mô tả')}>
            {displayDescription}
          </Descriptions.Item>
        )}

        <Descriptions.Item label={t('request.detail.createdAt', 'Ngày gửi')}>
          <DateDisplay value={request.createdAt} />
        </Descriptions.Item>

        {request.resolvedAt && (
          <Descriptions.Item label={t('request.detail.resolvedAt', 'Ngày duyệt')}>
            <DateDisplay value={request.resolvedAt} />
          {displayActorName(request.resolvedByName)
            ? ` — ${displayActorName(request.resolvedByName)}`
            : ''}
          </Descriptions.Item>
        )}

        {request.rejectReason && (
          <Descriptions.Item label={t('request.detail.rejectReason', 'Lý do từ chối')}>
            <Typography.Text type="danger">
              {request.rejectReason}
            </Typography.Text>
          </Descriptions.Item>
        )}
      </Descriptions>

      <div style={{ marginTop: 24 }}>
        <Typography.Title level={5}>Lịch sử trạng thái</Typography.Title>
        <Timeline
          items={[
            {
              color: 'blue',
              children: (
                <>
                  <Typography.Text strong>Đã gửi yêu cầu</Typography.Text>
                  <div><DateDisplay value={request.createdAt} /></div>
                  <Typography.Text type="secondary">
                    {displayActorName(request.requesterName) || `#${request.requesterId}`}
                  </Typography.Text>
                </>
              ),
            },
            ...(request.resolvedAt ? [{
              color: request.status === 'APPROVED' ? 'green' : request.status === 'REJECTED' ? 'red' : 'gray',
              children: (
                <>
                  <Typography.Text strong>
                    {request.status === 'APPROVED'
                      ? 'Đã duyệt'
                      : request.status === 'REJECTED'
                        ? 'Đã từ chối'
                        : request.status === 'CANCELLED'
                          ? 'Đã hủy'
                          : `Trạng thái: ${request.status}`}
                  </Typography.Text>
                  <div><DateDisplay value={request.resolvedAt} /></div>
                  {(request.status === 'CANCELLED'
                    ? displayActorName(request.requesterName)
                    : displayActorName(request.resolvedByName)) && (
                    <Typography.Text type="secondary">
                      {request.status === 'CANCELLED'
                        ? displayActorName(request.requesterName)
                        : displayActorName(request.resolvedByName)}
                    </Typography.Text>
                  )}
                  {request.rejectReason && (
                    <div><Typography.Text type="danger">Lý do: {request.rejectReason}</Typography.Text></div>
                  )}
                </>
              ),
            }] : []),
          ]}
        />
      </div>

      {/* Cảnh báo conflict — chỉ hiện với COURSE_REVIEW */}
      <div style={{ marginTop: 24 }}>
        <CourseConflictAlert
          requestId={request.id}
          requestType={request.requestType as string}
          onConflictChange={setHasConflict}
        />
      </div>

      {/* Bảng điểm chi tiết — chỉ hiện với COURSE_GRADE_APPROVAL */}
      {request.requestType === 'COURSE_GRADE_APPROVAL' && (
        <GradeApprovalPanel request={request} />
      )}

      {/* Danh sách chứng chỉ chờ duyệt — chỉ hiện với COURSE_CERTIFICATE_APPROVAL */}
      {request.requestType === 'COURSE_CERTIFICATE_APPROVAL' && (
        <CourseCertificateApprovalPanel request={request} />
      )}

      {/* Thông tin mở lại bảng điểm (nếu đã từng được ADMIN mở khóa) */}
      {request.requestType === 'COURSE_GRADE_APPROVAL' && Boolean(request.responseData?.reopenReason) && (
        <Alert
          type="info"
          showIcon
          style={{ marginTop: 16 }}
          message="Bảng điểm đã được mở lại để chỉnh sửa"
          description={`Lý do: ${String(request.responseData?.reopenReason ?? '')}`}
        />
      )}

      {/* ADMIN mở lại bảng điểm đã duyệt */}
      {request.requestType === 'COURSE_GRADE_APPROVAL' && request.status === 'APPROVED' && courseId && (
        <ReopenGradeSheetAction
          courseId={courseId}
          onSuccess={() => {
            onRefresh();
            onClose();
          }}
        />
      )}

      {/* Actions duyệt / từ chối — chỉ hiện khi PENDING */}
      <RequestReviewActions
        request={request}
        hasConflict={hasConflict}
        onSuccess={(reviewed) => {
          onRefresh();
          if (request.requestType === 'COURSE_GRADE_APPROVAL' || request.requestType === 'COURSE_CERTIFICATE_APPROVAL') {
            onReviewed({ ...request, ...reviewed, payload: reviewed.payload ?? request.payload });
          } else {
            onClose();
          }
        }}
      />
    </Drawer>
  );
};

export default RequestDetailDrawer;
