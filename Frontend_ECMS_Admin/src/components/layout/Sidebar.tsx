// src/components/layout/Sidebar.tsx
import { Layout, Menu, Drawer, Grid } from 'antd';
import type { MenuProps } from 'antd';
import {
  DashboardOutlined,
  BookOutlined,
  TeamOutlined,
  FileTextOutlined,
  SettingOutlined,
  UserOutlined,
  ProfileOutlined,
  UserAddOutlined,
  FolderOutlined,
  DollarOutlined,
  SolutionOutlined,
  HomeOutlined,
  CalendarOutlined,
  AuditOutlined,
  ScanOutlined, // 🆕 Icon cho Face AI
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ADMIN_MENU, INSTRUCTOR_MENU } from '@/constants/routes';
import type { MenuItem } from '@/constants/routes';
import { useTranslation } from '@/hooks/useTranslation';
import { useUIStore } from '@/stores/uiStore';

const { Sider } = Layout;
const { useBreakpoint } = Grid;

type AntdMenuItem = NonNullable<MenuProps['items']>[number];

const ICON_MAP: Record<string, React.ReactNode> = {
  DashboardOutlined: <DashboardOutlined />,
  BookOutlined: <BookOutlined />,
  TeamOutlined: <TeamOutlined />,
  FileTextOutlined: <FileTextOutlined />,
  SettingOutlined: <SettingOutlined />,
  UserOutlined: <UserOutlined />,
  ProfileOutlined: <ProfileOutlined />,
  UserAddOutlined: <UserAddOutlined />,
  FolderOutlined: <FolderOutlined />,
  DollarOutlined: <DollarOutlined />,
  SolutionOutlined: <SolutionOutlined />,
  HomeOutlined: <HomeOutlined />,
  CalendarOutlined: <CalendarOutlined />,
  AuditOutlined: <AuditOutlined />,
  ScanOutlined: <ScanOutlined />, // 🆕 Map icon Face AI
};

const MENU_KEY_TRANSLATION_MAP: Record<string, string> = {
  '/admin/dashboard': 'menu.dashboard',
  '/admin/finance-overview': 'menu.financeOverview',
  '/admin/test/face-recognize': 'menu.faceRecognizeTest',
  '/admin/test/face-enroll': 'menu.faceEnrollTest',
  'leads': 'menu.leads',
  '/admin/leads': 'menu.leadList',
  '/admin/leads/statistics': 'menu.leadStatistics',
  'students': 'menu.students',
  '/admin/students': 'menu.studentList',
  'tuition': 'menu.tuition',
  '/admin/tuition': 'menu.invoices',
  '/admin/refunds': 'menu.refunds',
  '/admin/reconciliation': 'menu.reconciliation',
  '/admin/reports/revenue': 'menu.revenueReport',
  'enrollment': 'menu.enrollment',
  '/admin/enrollments': 'menu.enrollmentList',
  'courses': 'menu.courses',
  '/admin/courses': 'menu.courseList',
  '/admin/categories': 'menu.categories',
  '/admin/rooms': 'menu.rooms',
  'requests': 'menu.requests',
  '/admin/requests': 'menu.requestList',
  'users': 'menu.users',
  '/admin/users': 'menu.userList',
  'system': 'menu.system',
  '/admin/roles': 'menu.roles',
  '/admin/permissions': 'menu.permissions',
  '/admin/audit-logs': 'menu.auditLogs',
  'reports': 'menu.reports',
  '/admin/reports': 'menu.generalReports',
  '/instructor/dashboard': 'menu.dashboard',
  '/instructor/schedule': 'menu.instructorSchedule',
  '/instructor/courses': 'menu.myCourses',
  '/instructor/students': 'menu.students',
  '/instructor/assignments': 'menu.assignments',
  '/instructor/profile': 'common.profile',
  '/instructor/test/face-enroll': 'menu.faceEnrollTest',
};

interface Props {
  collapsed: boolean;
}

const Sidebar = ({ collapsed }: Props) => {
  const { user, isInstructor } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { toggleSidebar } = useUIStore();

  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const userRole = user?.roleCode;

  const renderItem = (item: MenuItem): AntdMenuItem => ({
    key: item.key,
    label: MENU_KEY_TRANSLATION_MAP[item.key] ? t(MENU_KEY_TRANSLATION_MAP[item.key]) : item.label,
    icon: item.icon ? ICON_MAP[item.icon as string] : undefined,
    children: item.children?.map(renderItem),
  });

  const filterMenuItem = (item: MenuItem): MenuItem | null => {
    if (item.roles && userRole && !item.roles.includes(userRole)) {
      return null;
    }

    if (item.children) {
      const filteredChildren = item.children
        .map(filterMenuItem)
        .filter((child): child is MenuItem => child !== null);

      if (filteredChildren.length === 0) {
        return null;
      }

      return {
        ...item,
        children: filteredChildren,
      };
    }

    return item;
  };

  const baseMenu = isInstructor() ? INSTRUCTOR_MENU : ADMIN_MENU;
  const menu = baseMenu
    .map(filterMenuItem)
    .filter((item): item is MenuItem => item !== null);

  const items = menu.map(renderItem);

  const getSelectedKey = (): string => {
    const path = location.pathname;
    for (const item of menu) {
      if (item.path && path === item.path) return item.key;
      if (item.children) {
        for (const child of item.children) {
          if (child.path && path === child.path) return child.key;
        }
      }
    }
    return path;
  };

  const menuContent = (
    <>
      <div
        style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
          padding: '0 12px',
          borderBottom: '1px solid rgba(255,255,255,.1)',
        }}
      >
        <img
          src="/logo.png"
          alt="ECMS Logo"
          style={{
            height: collapsed && !isMobile ? 38 : 48,
            width: collapsed && !isMobile ? 38 : 48,
            objectFit: 'contain',
            backgroundColor: '#fff',
            padding: 3,
            borderRadius: 8,
            flexShrink: 0,
          }}
        />
      </div>

      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[getSelectedKey()]}
        defaultOpenKeys={menu.filter((m) => m.children).map((m) => m.key)}
        items={items}
        onClick={({ key }) => {
          if (typeof key === 'string' && key.startsWith('/')) {
            navigate(key);
            if (isMobile) {
              toggleSidebar();
            }
          }
        }}
      />
    </>
  );

  if (isMobile) {
    return (
      <Drawer
        placement="left"
        open={!collapsed}
        onClose={toggleSidebar}
        closable={false}
        width={240}
        styles={{ body: { padding: 0, backgroundColor: '#001529' } }}
      >
        {menuContent}
      </Drawer>
    );
  }

  return (
    <Sider
      trigger={null}
      collapsible
      collapsed={collapsed}
      width={240}
      style={{
        overflow: 'auto',
        height: '100vh',
        position: 'sticky',
        top: 0,
        left: 0,
      }}
    >
      {menuContent}
    </Sider>
  );
};

export default Sidebar;
