import { notFound } from 'next/navigation'
import { BulkImport } from '@/components/author/BulkImport'
import { Crumbs } from '@/components/author/Crumbs'
import { getAuthorStory, listAuthorChapters } from '@/server/services/author'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Nhập nhiều chương · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const viewer = await requireViewer(`/tac-gia/truyen/${id}/nhap`, 'author')
  const story = await getAuthorStory(id, viewer)
  // Comic chapters are pages, not text: they come in one zip per chapter from the chapter form.
  if (story.type !== 'text') notFound()
  // The preview warns about numbers already taken, so it needs all of them.
  // shortcut: one query per 100 chapters each time the page opens; add a Repo call for chapter numbers if stories of thousands of chapters make this slow.
  const existing: number[] = []
  for (let page = 1; ; page++) {
    const list = await listAuthorChapters(id, viewer, { page, pageSize: 100 })
    existing.push(...list.items.map((c) => c.n))
    if (!list.hasMore) break
  }
  return (
    <div className="container-page pb-6">
      <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: story.title, href: `/tac-gia/truyen/${id}` }, { label: 'Nhập nhiều chương' }]} />
      <h1 className="pt-2 pb-3 text-xl font-extrabold tracking-tight md:text-2xl">Nhập nhiều chương</h1>
      <p className="pb-3 text-body text-mu">Các chương được tạo ở dạng nháp. Đăng hoặc hẹn giờ từng chương ở trang quản lý truyện.</p>
      <BulkImport storyId={id} existing={existing} />
    </div>
  )
}
