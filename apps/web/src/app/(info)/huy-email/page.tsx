import type { Metadata } from 'next'
import { UnsubscribeButton } from '@/components/info/UnsubscribeButton'

// The address holds a signature: keep it out of search engines and of the Referer header.
export const metadata: Metadata = { title: 'Hủy nhận email · Truyện Ơi', robots: { index: false, follow: false }, referrer: 'no-referrer' }

export default async function Page({ searchParams }: PageProps<'/huy-email'>) {
  const { u, t } = await searchParams
  return (
    <div className="container-page grid max-w-prose justify-items-start gap-4 py-8">
      <h1 className="text-2xl font-extrabold tracking-tight">Hủy nhận email</h1>
      <p>Bạn sẽ không nhận email tóm tắt thông báo từ Truyện Ơi nữa. Thông báo trên site vẫn giữ nguyên.</p>
      <UnsubscribeButton userId={typeof u === 'string' ? u : ''} token={typeof t === 'string' ? t : ''} />
    </div>
  )
}
