import React from 'react';
import { Button, Dropdown } from 'antd';
import { DownOutlined } from '@ant-design/icons';
import { useTranslation } from '@/hooks/useTranslation';
import type { LocaleType } from '@/stores/localeStore';

interface LanguageOption {
  key: LocaleType;
  label: string;
}

const LANGUAGES: LanguageOption[] = [
  { key: 'en', label: 'English' },
  { key: 'vi', label: 'Tiếng Việt' },
];

const LanguageFlag: React.FC<{ locale: LocaleType }> = ({ locale }) => (
  <svg
    width="24"
    height="16"
    viewBox="0 0 24 16"
    aria-hidden="true"
    focusable="false"
    style={{ display: 'block', flexShrink: 0, borderRadius: 2 }}
  >
    {locale === 'vi' ? (
      <>
        <rect width="24" height="16" fill="#da251d" />
        <path
          d="m12 2.1 1.45 4.43 4.66.02-3.76 2.74 1.43 4.42L12 10.98l-3.78 2.73 1.43-4.42-3.76-2.74 4.66-.02L12 2.1Z"
          fill="#ffdf00"
        />
      </>
    ) : (
      <>
        <rect width="24" height="16" fill="#012169" />
        <path d="m0 0 24 16M24 0 0 16" stroke="#fff" strokeWidth="4" />
        <path d="m0 0 24 16M24 0 0 16" stroke="#c8102e" strokeWidth="1.5" />
        <path d="M12 0v16M0 8h24" stroke="#fff" strokeWidth="6" />
        <path d="M12 0v16M0 8h24" stroke="#c8102e" strokeWidth="2.5" />
      </>
    )}
    <rect x="0.5" y="0.5" width="23" height="15" rx="1.5" fill="none" stroke="#172554" strokeOpacity="0.14" />
  </svg>
);

const LanguageDropdown: React.FC = () => {
  const { locale, setLocale } = useTranslation();

  const current = LANGUAGES.find((l) => l.key === locale) || LANGUAGES[1];

  const menuItems = LANGUAGES.map((item) => {
    const isActive = item.key === locale;
    return {
      key: item.key,
      label: (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            padding: '8px 14px',
            fontSize: 14,
            fontWeight: isActive ? 700 : 500,
            color: '#23262f',
            background: isActive ? '#dbeafe' : 'transparent',
            borderRadius: 8,
            transition: 'background 0.15s ease',
          }}
        >
          <LanguageFlag locale={item.key} />
          {item.label}
        </div>
      ),
      style: {
        padding: 2,
        backgroundColor: 'transparent',
      },
      onClick: () => {
        setLocale(item.key);
      },
    };
  });

  return (
    <Dropdown
      menu={{
        items: menuItems,
        style: {
          padding: 6,
          borderRadius: 12,
          border: '1px solid #dbe6f3',
          boxShadow: '0 18px 36px -20px rgba(35, 38, 47, 0.45)',
          minWidth: 150,
        },
      }}
      placement="bottomRight"
      trigger={['click']}
    >
      <Button
        className="language-switch"
        aria-label={`Language: ${current.label}`}
        title={current.label}
      >
        <span className="language-flag"><LanguageFlag locale={current.key} /></span>
        <DownOutlined style={{ fontSize: 10 }} />
      </Button>
    </Dropdown>
  );
};

export default LanguageDropdown;
