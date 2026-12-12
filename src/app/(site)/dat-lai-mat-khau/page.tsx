import { AuthShell } from '@/components/auth/AuthShell'
import { ResetForm } from '@/components/auth/ResetForm'

export const metadata = { title: 'Đặt lại mật khẩu · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ searchParams }: PageProps<'/dat-lai-mat-khau'>) {
  const { token, error } = await searchParams
  return (
    <AuthShell title="Đặt lại mật khẩu" subtitle="Chọn mật khẩu mới cho tài khoản của bạn.">
      <ResetForm token={typeof token === 'string' ? token : null} error={typeof error === 'string' ? error : null} />
    </AuthShell>
  )
}
