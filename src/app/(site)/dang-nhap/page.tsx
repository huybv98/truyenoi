import { AuthForm } from '@/components/auth/AuthForm'
import { AuthShell } from '@/components/auth/AuthShell'
import { safeNext } from '@/server/session'

export const metadata = { title: 'Đăng nhập · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ searchParams }: PageProps<'/dang-nhap'>) {
  const { next } = await searchParams
  return (
    <AuthShell title="Đăng nhập" subtitle="Lưu tủ truyện, đồng bộ chỗ đang đọc.">
      <AuthForm mode="login" next={safeNext(typeof next === 'string' ? next : null)} />
    </AuthShell>
  )
}
