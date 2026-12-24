import { Dropdown, Avatar, Button } from 'antd';
import { DownOutlined, UserOutlined } from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import { ROLE_LABEL } from '@/constants/roles';

const UserDropdown = () => {
  const { user, logout, isAdmin, isInstructor } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    try {
      await logout();
      toast.success(t('common.logout'));
      navigate('/login', { replace: true });
    } catch {
      toast.error('Logout failed');
    }
  };

  const workspace = isAdmin()
    ? { label: 'Trang quản trị', path: '/admin/dashboard' }
    : isInstructor()
      ? { label: 'Trang giảng viên', path: '/instructor/dashboard' }
      : { label: 'Trang học viên', path: '/student/dashboard' };

  const itemStyle = (active: boolean, danger = false) => ({
    padding: '8px 14px',
    fontSize: 14,
    fontWeight: active ? 700 : 500,
    color: danger ? '#be123c' : '#23262f',
    background: active ? '#dbeafe' : 'transparent',
    borderRadius: 8,
    transition: 'background 0.15s ease',
  });

  const menuItems = [
    {
      key: 'workspace',
      label: (
        <div style={itemStyle(location.pathname === workspace.path)}>{workspace.label}</div>
      ),
      style: { padding: 2, backgroundColor: 'transparent' },
      onClick: () => navigate(workspace.path),
    },
    { type: 'divider' as const },
    {
      key: 'logout',
      label: <div style={itemStyle(false, true)}>{t('common.logout')}</div>,
      style: { padding: 2, backgroundColor: 'transparent' },
      onClick: handleLogout,
    },
  ];

  return (
    <Dropdown
      menu={{
        items: menuItems,
        style: {
          padding: 6,
          borderRadius: 12,
          border: '1px solid #dbe6f3',
          boxShadow: '0 18px 36px -20px rgba(35, 38, 47, 0.45)',
          minWidth: 190,
        },
      }}
      placement="bottomRight"
      trigger={['click']}
    >
      <Button
        className="user-switch"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          height: 40,
          padding: '0 10px 0 6px',
          borderRadius: 10,
          borderColor: 'rgba(35, 38, 47, 0.22)',
          background: 'transparent',
          color: 'var(--ecms-ink, #23262f)',
          fontWeight: 700,
          boxShadow: 'none',
        }}
      >
        <Avatar
          size={28}
          src={user?.avatarUrl || undefined}
          icon={!user?.avatarUrl ? <UserOutlined /> : undefined}
          style={{ backgroundColor: '#1677ff', flexShrink: 0 }}
        />
        <span
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            lineHeight: 1.15,
          }}
        >
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>{user?.fullName || 'User'}</span>
          <span style={{ fontSize: 10.5, fontWeight: 500, color: '#8c8c8c' }}>
            {user?.roleCode ? ROLE_LABEL[user.roleCode] : ''}
          </span>
        </span>
        <DownOutlined style={{ fontSize: 10 }} />
      </Button>
    </Dropdown>
  );
};

export default UserDropdown;
