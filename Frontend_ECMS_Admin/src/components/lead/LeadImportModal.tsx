// src/components/lead/LeadImportModal.tsx
// Modal tải file Excel mẫu và import hàng loạt danh sách Lead (.xlsx).
import { useState } from 'react';
import { Alert, Button, Col, Modal, Row, Space, Statistic, Typography, Upload } from 'antd';
import type { UploadFile } from 'antd/es/upload/interface';
import { DownloadOutlined, FileExcelOutlined, InboxOutlined } from '@ant-design/icons';
import toast from 'react-hot-toast';
import { leadApi } from '@/services/api/leads';
import type { LeadImportResult } from '@/services/types/lead';

const { Dragger } = Upload;
const { Text } = Typography;

interface LeadImportModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const LeadImportModal = ({ open, onClose, onSuccess }: LeadImportModalProps) => {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [downloading, setDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<LeadImportResult | null>(null);

  const handleClose = () => {
    setFileList([]);
    setResult(null);
    onClose();
  };

  const handleDownloadTemplate = async () => {
    setDownloading(true);
    try {
      const blob = await leadApi.downloadImportTemplate();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'mau_import_lead.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Đã tải file Excel mẫu');
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Không tải được file Excel mẫu');
    } finally {
      setDownloading(false);
    }
  };

  const handleImport = async () => {
    const rawFile = fileList[0]?.originFileObj;
    if (!rawFile) {
      toast.error('Vui lòng chọn file Excel (.xlsx)');
      return;
    }
    setUploading(true);
    try {
      const res = await leadApi.importExcel(rawFile);
      setResult(res);
      toast.success(`Import hoàn tất: đã tạo ${res.created}/${res.total} Lead`);
      onSuccess();
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Import file Excel thất bại');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      title={
        <Space>
          <FileExcelOutlined style={{ color: '#16a34a' }} />
          <span>Nhập danh sách Lead hàng loạt từ Excel</span>
        </Space>
      }
      open={open}
      onCancel={handleClose}
      width={600}
      footer={[
        <Button
          key="template"
          icon={<DownloadOutlined />}
          loading={downloading}
          onClick={handleDownloadTemplate}
          style={{ float: 'left' }}
        >
          Tải file Excel mẫu (.xlsx)
        </Button>,
        <Button key="close" onClick={handleClose}>
          Đóng
        </Button>,
        <Button
          key="submit"
          type="primary"
          loading={uploading}
          disabled={fileList.length === 0}
          onClick={handleImport}
        >
          Bắt đầu Import
        </Button>,
      ]}
      destroyOnClose
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16, borderRadius: 8 }}
        message="Hướng dẫn nhập Lead từ Excel"
        description={
          <div style={{ fontSize: 13 }}>
            1. Bấm <b>Tải file Excel mẫu (.xlsx)</b> ở góc dưới bên trái để lấy đúng cấu trúc cột.
            <br />
            2. Điền danh sách khách hàng tiềm năng vào file và tải lên ở khung bên dưới (các Lead trùng SĐT/Email đang mở sẽ tự động được bỏ qua).
          </div>
        }
      />

      <Dragger
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        maxCount={1}
        fileList={fileList}
        beforeUpload={(file) => {
          if (!file.name.toLowerCase().endsWith('.xlsx')) {
            toast.error('Chỉ hỗ trợ định dạng .xlsx');
            return Upload.LIST_IGNORE;
          }
          setFileList([{ uid: file.uid, name: file.name, status: 'done', originFileObj: file }]);
          setResult(null);
          return false;
        }}
        onRemove={() => {
          setFileList([]);
          setResult(null);
        }}
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined style={{ color: '#16a34a' }} />
        </p>
        <p className="ant-upload-text">Kéo thả file Excel (.xlsx) vào đây hoặc bấm để chọn tệp</p>
        <p className="ant-upload-hint">Hỗ trợ tệp .xlsx theo đúng biểu mẫu hệ thống</p>
      </Dragger>

      {result && (
        <div
          style={{
            marginTop: 16,
            padding: 14,
            borderRadius: 10,
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
          }}
        >
          <Row gutter={12}>
            <Col span={8}>
              <Statistic title="Tổng dòng" value={result.total} />
            </Col>
            <Col span={8}>
              <Statistic
                title="Đã tạo thành công"
                value={result.created}
                styles={{ content: { color: '#16a34a' } }}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title="Trùng (bỏ qua)"
                value={result.skippedDuplicates}
                styles={{ content: { color: '#d97706' } }}
              />
            </Col>
          </Row>

          {result.errors && result.errors.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <Text type="danger" strong>
                Chi tiết lỗi ({result.errors.length} dòng):
              </Text>
              <div
                style={{
                  maxHeight: 150,
                  overflowY: 'auto',
                  marginTop: 6,
                  padding: '8px 12px',
                  background: '#fff',
                  border: '1px solid #fecaca',
                  borderRadius: 6,
                  fontSize: 12.5,
                  color: '#b91c1c',
                }}
              >
                {result.errors.map((err, idx) => (
                  <div key={idx}>• {err}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};

export default LeadImportModal;
