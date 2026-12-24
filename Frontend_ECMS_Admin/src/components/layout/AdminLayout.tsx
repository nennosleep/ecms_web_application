import { Layout } from 'antd';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';
import FastClaimModal from '@/components/lead/FastClaimModal';
import { useUIStore } from '@/stores/uiStore';
import { useAuth } from '@/hooks/useAuth';

const { Content } = Layout;

const AdminLayout = () => {
  const { sidebarCollapsed } = useUIStore();
  const { user } = useAuth();

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sidebar collapsed={sidebarCollapsed} />
      <Layout>
        <Header />
        <Content
          style={{
            padding: 24,
            background: '#f5f5f5',
            minHeight: 'calc(100vh - 64px)',
          }}
        >
          <Outlet />
        </Content>
      </Layout>
      {user?.roleCode !== 'ACCOUNTANT' && <FastClaimModal />}
    </Layout>
  );
};

export default AdminLayout;
