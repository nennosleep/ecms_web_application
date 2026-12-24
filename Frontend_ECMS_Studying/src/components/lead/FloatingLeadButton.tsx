import { Badge, Button } from 'antd';
import { useTranslation } from '@/hooks/useTranslation';

interface FloatingLeadButtonProps {
  onClick: () => void;
}

export default function FloatingLeadButton({ onClick }: FloatingLeadButtonProps) {
  const { t } = useTranslation();

  return (
    <div className="floating-lead">
      <Badge count="Hot" offset={[-10, 0]} color="#dc2626">
        <Button
          type="primary"
          shape="round"
          size="large"
          className="floating-lead-btn"
          onClick={onClick}
          style={{
            height: 52,
            padding: '0 26px',
            fontSize: 15,
            fontWeight: 700,
            background: 'var(--ecms-ink, #23262f)',
            borderColor: 'rgba(255, 255, 255, 0.75)',
            boxShadow: '0 18px 32px -18px rgba(35, 38, 47, 0.55)',
            cursor: 'pointer',
          }}
        >
          {t('home.hero.cta', 'Nhận tư vấn ngay')}
        </Button>
      </Badge>
    </div>
  );
}
