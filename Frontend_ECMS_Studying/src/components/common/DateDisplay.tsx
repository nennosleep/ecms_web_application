import { formatDate, formatDateTime, formatRelative } from '@/utils/format';
import { useLocaleStore } from '@/stores/localeStore';

interface Props {
  value?: string | Date | null;
  format?: 'short' | 'long' | 'relative';
}

const DateDisplay = ({ value, format = 'short' }: Props) => {
  const locale = useLocaleStore((state) => state.locale);
  if (!value) return <span>{locale === 'en' ? 'Not available' : 'Chưa cập nhật'}</span>;

  const text =
    format === 'long' ? formatDateTime(value) : format === 'relative' ? formatRelative(value) : formatDate(value);

  return <span>{text}</span>;
};

export default DateDisplay;
