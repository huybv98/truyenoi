import Link from 'next/link'
import { AuthorApplicationForm } from '@/components/me/AuthorApplicationForm'
import { Button } from '@/components/ui/button'
import { getMyApplication, MOD_CANNOT_APPLY } from '@/server/services/applications'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Đăng ký làm tác giả · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  const viewer = await requireViewer('/toi/dang-ky-tac-gia')
  const author = viewer.role === 'author' || viewer.role === 'admin'
  const app = author || viewer.role === 'mod' ? null : await getMyApplication(viewer)
  return (
    <div className="container-page pb-8">
      {/* Narrow column on the header's left edge: a form this short reads badly at full width. */}
      <div className="max-w-2xl">
        {/* The app header already says "Đăng ký tác giả". */}
        <h1 className="pt-3.5 text-xl font-extrabold tracking-tight max-md:sr-only md:text-2xl">Đăng ký làm tác giả</h1>
        {author ? (
          <div className="mt-3.5 grid justify-items-start gap-3">
            <p className="text-sm">Bạn đã có quyền đăng truyện.</p>
            <Button asChild><Link href="/tac-gia">Vào Khu tác giả</Link></Button>
          </div>
        ) : viewer.role === 'mod' ? (
          <p className="mt-3.5 text-sm">{MOD_CANNOT_APPLY}.</p>
        ) : (
          <>
            <p className="mt-3.5 mb-4 text-sm text-mu">Gửi đơn để được đăng truyện. Admin xem đơn và trả lời trong Thông báo; truyện mới của tác giả cũng được duyệt trước khi hiện công khai.</p>
            <AuthorApplicationForm initial={app} now={new Date().toISOString()} />
          </>
        )}
      </div>
    </div>
  )
}
