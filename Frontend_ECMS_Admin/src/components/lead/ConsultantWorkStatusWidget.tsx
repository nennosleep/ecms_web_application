import { useEffect, useState } from 'react';
import { Select, Tooltip } from 'antd';
import toast from 'react-hot-toast';
import { leadApi } from '@/services/api/leads';
import { useTranslation } from '@/hooks/useTranslation';

interface Props {
  value?: string;
  onChange?: (status: string) => void;
  style?: React.CSSProperties;
}

const WORK_STATUS_KEYS = ['AVAILABLE', 'BUSY', 'ON_LEAVE', 'SICK_LEAVE'] as const;

export const ConsultantWorkStatusWidget = ({ value, onChange, style }: Props) => {
  const { t } = useTranslation();
  const [currentStatus, setCurrentStatus] = useState<string>(value || 'AVAILABLE');
  const [loading, setLoading] = useState(false);

  const workStatusOptions = WORK_STATUS_KEYS.map((key) => ({
    value: key,
    label: t(`workStatus.${key}`),
    tooltip: t(`workStatus.${key}.tooltip`),
  }));

  useEffect(() => {
    if (value) {
      setCurrentStatus(value);
      return;
    }
    // Fetch initial status from backend
    (async () => {
      try {
        const res = await leadApi.getWorkStatus();
        if (res?.workStatus) {
          setCurrentStatus(res.workStatus);
          onChange?.(res.workStatus);
        }
      } catch {
        // Fallback default
      }
    })();
  }, [value]);

  // Đồng bộ trạng thái khi có sự kiện đổi trạng thái từ FastClaimModal / NotificationDropdown
  useEffect(() => {
    const handleWorkStatusChanged = (e: Event) => {
      const nextStatus = (e as CustomEvent<string>).detail;
      if (nextStatus) {
        setCurrentStatus(nextStatus);
        onChange?.(nextStatus);
      }
    };
    window.addEventListener('CONSULTANT_WORK_STATUS_CHANGED', handleWorkStatusChanged);
    return () => {
      window.removeEventListener('CONSULTANT_WORK_STATUS_CHANGED', handleWorkStatusChanged);
    };
  }, [onChange]);

  const handleChange = async (newVal: string) => {
    setLoading(true);
    try {
      await leadApi.updateWorkStatus(newVal);
      setCurrentStatus(newVal);
      onChange?.(newVal);
      window.dispatchEvent(new CustomEvent('CONSULTANT_WORK_STATUS_CHANGED', { detail: newVal }));
      const opt = workStatusOptions.find((o) => o.value === newVal);
      toast.success(`${t('common.status')}: ${opt?.label || newVal}`);
    } catch (err) {
      const e = err as { message?: string };
      toast.error(e?.message || 'Không thể cập nhật trạng thái làm việc');
    } finally {
      setLoading(false);
    }
  };

  const selectedOpt = workStatusOptions.find((o) => o.value === currentStatus);

  return (
    <Tooltip title={selectedOpt?.tooltip || t('common.status')}>
      <Select
        value={currentStatus}
        onChange={handleChange}
        loading={loading}
        style={{ width: 195, height: 38, ...style }}
        options={workStatusOptions.map((o) => ({
          value: o.value,
          label: (
            <span style={{ fontSize: 13, fontWeight: 500 }}>
              {o.label}
            </span>
          ),
        }))}
      />
    </Tooltip>
  );
};

export default ConsultantWorkStatusWidget;
