// src/components/certificate/CertificateScoreImportModal.tsx
import React, { useState } from 'react';
import {
  Modal,
  Button,
  Upload,
  Alert,
  Table,
  Space,
  Typography,
  Tag,
  Divider,
  message,
} from 'antd';
import type { UploadFile } from 'antd';
import {
  DownloadOutlined,
  InboxOutlined,
  FileExcelOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { issuedDocumentApi } from '../../../services/api/certificate/issuedDocumentApi';
import type {
  ScoreImportResult,
  ScoreImportRowError,
} from '../../../services/types/cetificate/issuedDocument';

const { Text, Title } = Typography;
const { Dragger } = Upload;

interface CertificateScoreImportModalProps {
  open: boolean;
  courseId: number;
  courseCode?: string;
  certificateTypeName?: string | null;
  locked?: boolean;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
}

export const CertificateScoreImportModal: React.FC<CertificateScoreImportModalProps> = ({
  open,
  courseId,
  courseCode,
  certificateTypeName,
  locked = false,
  onClose,
  onSuccess,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [importResult, setImportResult] = useState<ScoreImportResult | null>(null);

  const handleDownloadTemplate = async () => {
    setDownloading(true);
    try {
      const blob = await issuedDocumentApi.downloadScoreTemplateBlob(courseId);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeCode = (courseCode || `course-${courseId}`).replace(/[^a-zA-Z0-9_-]/g, '_');
      link.href = url;
      link.setAttribute('download', `Mau_Bang_Diem_${safeCode}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success('Đã tải xuống file Excel mẫu bảng điểm');
    } catch {
      message.error('Không thể tải file Excel mẫu. Vui lòng thử lại.');
    } finally {
      setDownloading(false);
    }
  };

  const handleUpload = async () => {
    const rawFile = fileList[0]?.originFileObj;
    if (!rawFile) {
      message.warning('Vui lòng chọn file Excel (.xlsx) trước khi tải lên');
      return;
    }

    setUploading(true);
    setImportResult(null);
    try {
      const result = await issuedDocumentApi.importScoresExcel(courseId, rawFile);
      setImportResult(result);

      if (result.successCount > 0) {
        message.success(
          `Đã nhập điểm thành công cho ${result.successCount}/${result.totalRows} học viên`,
        );
        await onSuccess();
      } else if (result.failedCount > 0) {
        message.warning('Không có dòng hợp lệ nào được lưu. Vui lòng kiểm tra danh sách lỗi bên dưới.');
      }
    } catch (err: any) {
      const apiMsg =
        err?.response?.data?.message ||
        err?.message ||
        'Lỗi khi xử lý file Excel bảng điểm';
      message.error(apiMsg);
    } finally {
      setUploading(false);
    }
  };

  const handleModalClose = () => {
    setFileList([]);
    setImportResult(null);
    onClose();
  };

  const errorColumns = [
    {
      title: 'Dòng Excel',
      dataIndex: 'row',
      key: 'row',
      width: 100,
      render: (row: number) => <Tag color="red">Dòng {row}</Tag>,
    },
    {
      title: 'Mã ghi danh',
      dataIndex: 'enrollmentId',
      key: 'enrollmentId',
      width: 120,
      render: (id?: number | null) => (id != null ? `#${id}` : '—'),
    },
    {
      title: 'Học viên',
      dataIndex: 'studentName',
      key: 'studentName',
      width: 180,
      render: (name?: string) => name || '—',
    },
    {
      title: 'Chi tiết lỗi',
      dataIndex: 'message',
      key: 'message',
      render: (msg: string) => <Text type="danger">{msg}</Text>,
    },
  ];

  return (
    <Modal
      open={open}
      title={
        <Space>
          <FileExcelOutlined style={{ color: '#16a34a' }} />
          <span>Nhập điểm chứng chỉ / bảng điểm từ Excel</span>
        </Space>
      }
      onCancel={handleModalClose}
      width={720}
      footer={[
        <Button key="close" onClick={handleModalClose}>
          Đóng
        </Button>,
        <Button
          key="submit"
          type="primary"
          loading={uploading}
          disabled={fileList.length === 0 || locked}
          onClick={handleUpload}
        >
          Tải lên & Lưu bản nháp
        </Button>,
      ]}
    >
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        {locked && (
          <Alert
            type="warning"
            showIcon
            message="Điểm chứng chỉ đang bị khóa"
            description="Bảng điểm đang chờ duyệt hoặc đã được duyệt. ADMIN cần mở lại bảng điểm trước khi nhập hoặc sửa điểm."
          />
        )}
        {/* Bước 1: Tải file mẫu */}
        <div
          style={{
            padding: '12px 16px',
            background: '#f8fafc',
            borderRadius: 8,
            border: '1px solid #e2e8f0',
          }}
        >
          <Space
            style={{ width: '100%', justifyContent: 'space-between' }}
            wrap
          >
            <div>
              <Title level={5} style={{ margin: 0 }}>
                Bước 1: Tải file Excel mẫu của khóa học
              </Title>
              <Text type="secondary" style={{ fontSize: 13 }}>
                File mẫu đã điền sẵn danh sách học viên và các cột điểm theo quy ước
                {certificateTypeName ? ` (${certificateTypeName})` : ''}.
              </Text>
            </div>
            <Button
              icon={<DownloadOutlined />}
              loading={downloading}
              onClick={handleDownloadTemplate}
            >
              Tải mẫu Excel (.xlsx)
            </Button>
          </Space>
        </div>

        {/* Bước 2: Chọn file tải lên */}
        <div>
          <Title level={5} style={{ marginBottom: 8 }}>
            Bước 2: Chọn file Excel đã điền điểm
          </Title>
          <Dragger
            disabled={locked}
            accept=".xlsx"
            maxCount={1}
            fileList={fileList}
            beforeUpload={(file) => {
              if (!file.name.toLowerCase().endsWith('.xlsx')) {
                message.error('Chỉ hỗ trợ định dạng file .xlsx');
                return Upload.LIST_IGNORE;
              }
              setFileList([
                {
                  uid: file.uid,
                  name: file.name,
                  status: 'done',
                  originFileObj: file,
                },
              ]);
              setImportResult(null);
              return false;
            }}
            onRemove={() => {
              setFileList([]);
              setImportResult(null);
            }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined style={{ color: '#16a34a' }} />
            </p>
            <p className="ant-upload-text">
              Nhấp hoặc kéo thả file <strong>.xlsx</strong> vào khu vực này
            </p>
            <p className="ant-upload-hint">
              Hệ thống sẽ tự động tính điểm tổng, quy đổi CEFR (nếu có) và cập nhật vào bản nháp (DRAFT).
            </p>
          </Dragger>
        </div>

        {/* Bước 3: Báo cáo kết quả import */}
        {importResult && (
          <>
            <Divider style={{ margin: '8px 0' }} />
            <Alert
              type={importResult.failedCount === 0 ? 'success' : 'warning'}
              showIcon
              message={
                <Space size="large">
                  <span>
                    Tổng số dòng đọc: <strong>{importResult.totalRows}</strong>
                  </span>
                  <span style={{ color: '#16a34a' }}>
                    <CheckCircleOutlined /> Thành công:{' '}
                    <strong>{importResult.successCount}</strong>
                  </span>
                  {importResult.failedCount > 0 && (
                    <span style={{ color: '#dc2626' }}>
                      <CloseCircleOutlined /> Lỗi:{' '}
                      <strong>{importResult.failedCount}</strong>
                    </span>
                  )}
                </Space>
              }
              description={
                importResult.failedCount > 0
                  ? 'Các dòng hợp lệ đã được lưu bản nháp. Vui lòng sửa các dòng lỗi dưới đây và tải lên lại.'
                  : 'Tất cả bản ghi điểm đã được lưu vào bản nháp chứng chỉ/bảng điểm.'
              }
            />

            {importResult.errors.length > 0 && (
              <Table<ScoreImportRowError>
                size="small"
                rowKey={(record) => `${record.row}-${record.enrollmentId ?? 'err'}`}
                columns={errorColumns}
                dataSource={importResult.errors}
                pagination={{ pageSize: 5, hideOnSinglePage: true }}
                scroll={{ y: 220 }}
              />
            )}
          </>
        )}
      </Space>
    </Modal>
  );
};

export default CertificateScoreImportModal;
