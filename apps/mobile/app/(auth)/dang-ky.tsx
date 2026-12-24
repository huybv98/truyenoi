import { AuthForm } from '@/auth/AuthForm'
import { AuthShell } from '@/auth/AuthShell'

export default function SignUp() {
  return <AuthShell title="Đăng ký" subtitle="Tạo tài khoản để lưu tủ truyện và đồng bộ chỗ đang đọc."><AuthForm mode="register" /></AuthShell>
}
