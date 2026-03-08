import {
  AppstoreOutlined,
  CalendarOutlined,
  FileTextOutlined,
  FundProjectionScreenOutlined,
  HomeOutlined,
  SettingOutlined,
  TeamOutlined,
  ToolOutlined
} from '@ant-design/icons';
import { Layout, Menu, Typography } from 'antd';
import { useMemo, useState } from 'react';
import CalculatorPage from './pages/CalculatorPage';
import CalendarPage from './pages/CalendarPage';
import CustomerPage from './pages/CustomerPage';
import DashboardPage from './pages/DashboardPage';
import DocumentPage from './pages/DocumentPage';
import ErrorBoundary from './ErrorBoundary';
import ReportPage from './pages/ReportPage';
import SettingsPage from './pages/SettingsPage';
import TaskPage from './pages/TaskPage';

const { Header, Sider, Content } = Layout;
const { Text, Title } = Typography;

type PageKey =
  | 'dashboard'
  | 'customers'
  | 'tasks'
  | 'calendar'
  | 'calculator'
  | 'documents'
  | 'reports'
  | 'settings';

const menuItems = [
  { key: 'dashboard', icon: <HomeOutlined />, label: '總覽' },
  { key: 'customers', icon: <TeamOutlined />, label: '客戶管理' },
  { key: 'tasks', icon: <AppstoreOutlined />, label: '任務進度' },
  { key: 'calendar', icon: <CalendarOutlined />, label: '行事曆' },
  { key: 'calculator', icon: <ToolOutlined />, label: '計算工具' },
  { key: 'documents', icon: <FileTextOutlined />, label: '文件管理' },
  { key: 'reports', icon: <FundProjectionScreenOutlined />, label: '固定資產' },
  { key: 'settings', icon: <SettingOutlined />, label: '系統設定' }
];

export default function App() {
  const [activePage, setActivePage] = useState<PageKey>('dashboard');

  const pageNode = useMemo(() => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'customers':
        return <CustomerPage />;
      case 'tasks':
        return <TaskPage />;
      case 'calendar':
        return <CalendarPage />;
      case 'calculator':
        return <CalculatorPage />;
      case 'documents':
        return <DocumentPage />;
      case 'reports':
        return <ReportPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  }, [activePage]);

  return (
    <Layout className="app-layout">
      <Sider width={240} className="app-sider" theme="dark">
        <div className="brand-block">
          <Title level={4} className="brand-title">
            會計事務所系統
          </Title>
          <Text className="brand-subtitle">離線桌面版</Text>
        </div>
        <Menu
          mode="inline"
          theme="dark"
          selectedKeys={[activePage]}
          items={menuItems}
          onClick={(event) => setActivePage(event.key as PageKey)}
        />
      </Sider>
      <Layout>
        <Header className="app-header">
          <Title level={4} style={{ margin: 0 }}>
            {menuItems.find((item) => item.key === activePage)?.label}
          </Title>
        </Header>
        <Content className="app-content">
          <div className="page-container">
            <ErrorBoundary pageName={menuItems.find((item) => item.key === activePage)?.label}>
              {pageNode}
            </ErrorBoundary>
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}
