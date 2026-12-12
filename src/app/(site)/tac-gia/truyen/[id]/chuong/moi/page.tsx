import { Crumbs } from '@/components/author/Crumbs'
import { ChapterForm } from '@/components/author/ChapterForm'
import { getAuthorDashboard, getAuthorStory, listAuthorChapters } from '@/server/services/author'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Đăng chương mới · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const viewer = await requireViewer(`/tac-gia/truyen/${id}/chuong/moi`, 'author')
  const [story, list, { image, audio }] = await Promise.all([getAuthorStory(id, viewer), listAuthorChapters(id, viewer, { pageSize: 100 }), getAuthorDashboard(viewer)])
  const next = Math.max(0, ...list.items.map((c) => c.n)) + 1
  return (
    <>
      <div className="container-page"><Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: story.title, href: `/tac-gia/truyen/${id}` }, { label: 'Chương mới' }]} /></div>
      <ChapterForm
        storyId={id} storyTitle={story.title} type={story.type} initial={{ n: next, title: '' }}
        imageRemaining={image.limitBytes - image.usedBytes} audioRemaining={audio.limitBytes - audio.usedBytes}
      />
    </>
  )
}
