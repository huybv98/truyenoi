import { AuthShell } from '@/components/auth/AuthShell'
import { ForgotForm } from '@/components/auth/ForgotForm'
import { isMockMode } from '@/server/repo'

export const metadata = { title: 'Quên mật khẩu · Truyện Ơi', robots: { index: false, follow: false } }

export default function Page() {
  return (
    <AuthShell title="Quên mật khẩu" subtitle="Nhập email, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.">
      <ForgotForm backend={!isMockMode()} />
    </AuthShell>
  )
}
