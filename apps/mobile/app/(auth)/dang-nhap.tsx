import { AuthForm } from '@/auth/AuthForm'
import { AuthShell } from '@/auth/AuthShell'

export default function SignIn() {
  return <AuthShell title="Đăng nhập" subtitle="Lưu tủ truyện, đồng bộ chỗ đang đọc."><AuthForm mode="login" /></AuthShell>
}
