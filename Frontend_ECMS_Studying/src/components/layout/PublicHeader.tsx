import { Button, Space } from 'antd';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { PUBLIC_MENU } from '@/constants/routes';
import { useAuth } from '@/hooks/useAuth';
import LanguageDropdown from './LanguageDropdown';
import NotificationDropdown from './NotificationDropdown';
import UserDropdown from './UserDropdown';
import ecmsWordmark from '@/assets/ecms-logo.png';
import { useTranslation } from '@/hooks/useTranslation';

const PublicHeader = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <header className="public-header">
      <Link to="/" className="public-header-brand" aria-label={`ECMS - ${t('public.nav.home', 'Trang chủ')}`}>
        <img src={ecmsWordmark} alt="ECMS" height="38" />
      </Link>

      <nav className="public-header-nav" aria-label={t('public.header.aria', 'Điều hướng chính')}>
        {PUBLIC_MENU.map((item) => (
          <NavLink
            key={item.key}
            to={item.path || '/'}
            end={item.path === '/'}
            className={({ isActive }) =>
              `public-header-link${isActive ? ' is-active' : ''}`
            }
          >
            {t(`public.nav.${item.key === '/' ? 'home' : item.key.slice(1)}`, item.label)}
          </NavLink>
        ))}
      </nav>

      <Space className="public-header-actions" size={12} align="center">
        <LanguageDropdown />

        {isAuthenticated ? (
          <>
            <NotificationDropdown />
            <UserDropdown />
          </>
        ) : (
          <Button
            onClick={() => navigate('/login')}
            className="header-login-btn"
          >
            {t('public.header.login', 'Đăng nhập')}
          </Button>
        )}
      </Space>
    </header>
  );
};

export default PublicHeader;
