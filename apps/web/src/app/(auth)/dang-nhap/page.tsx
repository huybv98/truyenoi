import { AuthForm } from '@/components/auth/AuthForm'
import { AuthShell } from '@/components/auth/AuthShell'
import { oauthErrorText } from '@/server/auth-policy'
import { serverEnv } from '@/server/env'
import { isMockMode } from '@/server/repo'
import { safeNext } from '@/server/session'

export const metadata = { title: 'Đăng nhập · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ searchParams }: PageProps<'/dang-nhap'>) {
  const { next, error } = await searchParams
  const backend = !isMockMode()
  return (
    <AuthShell title="Đăng nhập" subtitle="Lưu tủ truyện, đồng bộ chỗ đang đọc.">
      <AuthForm
        mode="login" next={safeNext(typeof next === 'string' ? next : null)} backend={backend} google={backend && !!serverEnv().google}
        notice={typeof error === 'string' ? oauthErrorText(error) : null}
      />
    </AuthShell>
  )
}
