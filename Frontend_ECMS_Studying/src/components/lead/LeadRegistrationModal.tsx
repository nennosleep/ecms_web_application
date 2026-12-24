import { Modal } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import ecmsWordmark from '@/assets/ecms-logo.png';
import { useTranslation } from '@/hooks/useTranslation';
import LeadRegistrationForm from './LeadRegistrationForm';

interface LeadRegistrationModalProps {
  open: boolean;
  initialCourseId?: number;
  initialCourseTitle?: string;
  onClose: () => void;
}

export default function LeadRegistrationModal({
  open,
  initialCourseId,
  onClose,
}: LeadRegistrationModalProps) {
  const { t } = useTranslation();

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      destroyOnClose
      width={960}
      centered
      className="lead-modal"
      closeIcon={<CloseOutlined style={{ fontSize: 18, color: '#64748b' }} />}
      styles={{
        body: {
          padding: 0,
          maxHeight: 'calc(100vh - 64px)',
          overflowY: 'auto',
        },
      }}
      style={{
        borderRadius: 22,
        overflow: 'hidden',
      }}
    >
      <div className="lead-split lead-modal-split">
        <aside className="lead-poster lead-modal-poster" aria-label={t('lead.modal.aria', 'Giới thiệu ECMS')}>
          <span className="lead-modal-sparkle lead-modal-sparkle--one" aria-hidden="true">✦</span>
          <span className="lead-modal-sparkle lead-modal-sparkle--two" aria-hidden="true">✧</span>
          <span className="lead-modal-sparkle lead-modal-sparkle--three" aria-hidden="true">✦</span>
          <span className="lead-modal-sparkle lead-modal-sparkle--four" aria-hidden="true">✧</span>

          <div className="lead-modal-brand">
            <img className="lead-modal-wordmark" src={ecmsWordmark} alt="ECMS" />
          </div>

          <div className="lead-modal-copy">
            <h3 className="lead-poster-title">
              {t('lead.modal.title1', 'Bắt đầu từ mục tiêu')} <span>{t('lead.modal.title2', 'của bạn.')}</span>
            </h3>
            <p className="lead-poster-lead">
              {t('lead.modal.description', 'Chia sẻ nhu cầu học tập để tìm khóa học phù hợp và nhận tư vấn từ ECMS.')}
            </p>
          </div>

          <div className="lead-modal-note" aria-hidden="true">
            <span className="lead-modal-note-star">✦</span>
            <span className="lead-modal-note-lines"><i /><i /><i /></span>
            <span className="lead-modal-note-dot" />
          </div>

          <div className="lead-modal-footer">
            <span className="lead-modal-footer-star" aria-hidden="true">✧</span>
            <span>{t('lead.modal.footer', 'Học đúng hướng, tiến bộ từng ngày')}</span>
          </div>
        </aside>

        <div className="lead-form-only lead-modal-form">
          <LeadRegistrationForm
            initialCourseId={initialCourseId}
            compact
            onSuccess={() => {
              // Tự động đóng modal sau khi thành công
              setTimeout(() => {
                onClose();
              }, 1000);
            }}
          />
        </div>
      </div>
    </Modal>
  );
}
