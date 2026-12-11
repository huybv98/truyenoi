import { AuthForm } from '@/components/auth/AuthForm'
import { AuthShell } from '@/components/auth/AuthShell'
import { safeNext } from '@/server/session'

export const metadata = { title: 'Đăng ký · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ searchParams }: PageProps<'/dang-ky'>) {
  const { next } = await searchParams
  return (
    <AuthShell title="Đăng ký" subtitle="Tạo tài khoản để lưu tủ truyện và đồng bộ chỗ đang đọc.">
      <AuthForm mode="register" next={safeNext(typeof next === 'string' ? next : null)} />
    </AuthShell>
  )
}
