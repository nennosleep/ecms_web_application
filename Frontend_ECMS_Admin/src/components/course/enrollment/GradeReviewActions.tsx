import { Button, Popconfirm, Space, Tag, Tooltip } from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import type { GradeReviewStatusResponse } from '@/services/types/enrollment';

interface Props {
  gradeReviewStatus: GradeReviewStatusResponse | null;
  recalling: boolean;
  onRecall: () => void;
}

export default function GradeReviewActions({
  gradeReviewStatus,
  recalling,
  onRecall,
}: Props) {
  if (gradeReviewStatus?.status === 'APPROVED') {
    return (
      <Space size={6} wrap>
        <Tag color="success" icon={<CheckCircleOutlined />} className="py-1 px-2.5">
          Bảng điểm: Đã duyệt
        </Tag>
      </Space>
    );
  }

  if (gradeReviewStatus?.status === 'PENDING_APPROVAL') {
    return (
      <Space size={6} wrap>
        <Tag color="warning" icon={<ClockCircleOutlined />} className="py-1 px-2.5">
          Bảng điểm: Chờ duyệt
        </Tag>
        {gradeReviewStatus.canRecall && (
          <Popconfirm
            title="Thu hồi bảng điểm để chỉnh sửa?"
            description="Yêu cầu duyệt hiện tại sẽ bị hủy; sau khi sửa hãy gửi duyệt lại."
            onConfirm={onRecall}
            okText="Thu hồi"
            cancelText="Hủy"
          >
            <Button size="small" icon={<UndoOutlined />} loading={recalling}>
              Thu hồi
            </Button>
          </Popconfirm>
        )}
      </Space>
    );
  }

  const rejected = gradeReviewStatus?.status === 'REJECTED';

  return (
    <Space size={6} wrap>
      {rejected ? (
        <Tooltip title={gradeReviewStatus.rejectReason ? `Lý do: ${gradeReviewStatus.rejectReason}` : undefined}>
          <Tag color="error" icon={<CloseCircleOutlined />} className="py-1 px-2.5 cursor-help">
            Bảng điểm: Bị từ chối
          </Tag>
        </Tooltip>
      ) : null}
    </Space>
  );
}
