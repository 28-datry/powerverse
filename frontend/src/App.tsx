import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ConfigProvider, Layout, Menu, Badge, Button, Result, Spin } from 'antd'
import { DashboardOutlined, AppstoreOutlined, ControlOutlined, ScheduleOutlined, BellOutlined, UserOutlined, LogoutOutlined } from '@ant-design/icons'
import zhCN from 'antd/locale/zh_CN'
import { useAuthStore } from './stores/authStore'
import api from './services/api'
import Dashboard from './pages/Dashboard'
import GpuMonitor from './pages/GpuMonitor'
import ReservationList from './pages/ReservationList'
import ReservationCalendar from './pages/ReservationCalendar'
import Servers from './pages/Servers'
import Notifications from './pages/Notifications'
import UserManagement from './pages/UserManagement'
import ReservationTemplateList from './pages/ReservationTemplateList'

const { Header, Content } = Layout

function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const isInitializing = useAuthStore((state) => state.isInitializing)
  const initializeSession = useAuthStore((state) => state.initializeSession)
  const logout = useAuthStore((state) => state.logout)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    void initializeSession()
  }, [initializeSession])

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setUnreadCount(0)
      return
    }

    const fetchUnreadCount = async () => {
      try {
        const res = await api.get('/v1/messages/unread-count')
        setUnreadCount(res.data.count)
      } catch {
        setUnreadCount(0)
      }
    }

    void fetchUnreadCount()
    const interval = setInterval(fetchUnreadCount, 60000)
    return () => clearInterval(interval)
  }, [isAuthenticated, token])

  const menuItems = [
    { key: '/', icon: <DashboardOutlined />, label: '仪表盘' },
    { key: '/reservations', icon: <ScheduleOutlined />, label: '预约看板' },
    { key: '/templates', icon: <ScheduleOutlined />, label: '预约申请' },
    { key: '/calendar', icon: <ScheduleOutlined />, label: '预约日历' },
    { key: '/gpus', icon: <ControlOutlined />, label: 'GPU监控' },
    ...(user?.role === 'admin' || user?.role === 'operator'
      ? [{ key: '/servers', icon: <AppstoreOutlined />, label: '服务器' }]
      : []),
    ...(user?.role === 'admin'
      ? [{ key: '/users', icon: <UserOutlined />, label: '用户管理' }]
      : []),
    {
      key: '/notifications',
      icon: <BellOutlined />,
      label: <span>通知 {unreadCount > 0 && <Badge count={unreadCount} size="small" />}</span>,
    },
  ]

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key)
  }

  const handleLogout = () => {
    logout()
    window.location.href = '/'
  }

  if (isInitializing) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" />
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return (
      <Result
        status="warning"
        title="未获取到用户会话"
        subTitle="请通过携带 code 参数的地址进入系统，或在本地调试模式下访问首页。"
      />
    )
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center', padding: '0 24px', background: '#001529' }}>
        <div style={{ color: '#fff', fontSize: 18, fontWeight: 'bold', marginRight: 40 }}>
          PowerVerse
        </div>
        <Menu
          theme="dark"
          mode="horizontal"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={handleMenuClick}
          style={{ flex: 1, minWidth: 0 }}
        />
        <div style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: 16 }}>
          <span><UserOutlined /> {user.displayName || user.userName || user.username}</span>
          <span style={{ fontSize: 12, color: '#999' }}>({user.role})</span>
          <Button type="text" icon={<LogoutOutlined />} onClick={handleLogout} style={{ color: '#fff' }}>
            清除会话
          </Button>
        </div>
      </Header>
      <Content style={{ padding: 24 }}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/gpus" element={<GpuMonitor />} />
          <Route path="/reservations" element={<ReservationList />} />
          <Route path="/calendar" element={<ReservationCalendar />} />
          <Route path="/servers" element={<Servers />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/templates" element={<ReservationTemplateList />} />
          <Route path="/users" element={<UserManagement />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Content>
    </Layout>
  )
}

function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/*" element={<AppLayout />} />
      </Routes>
    </ConfigProvider>
  )
}

export default App
