import { Button, Card } from 'antd'
import { useNavigate } from 'react-router-dom'

export default function Login() {
  const navigate = useNavigate()

  return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0f2f5' }}>
      <Card title="PowerVerse" style={{ width: 420 }}>
        <p>登录认证入口已关闭，请直接通过首页访问系统。</p>
        <Button type="primary" block onClick={() => navigate('/')}>
          返回首页
        </Button>
      </Card>
    </div>
  )
}
