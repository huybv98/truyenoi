import { Crumbs } from '@/components/author/Crumbs'
import { StoryForm } from '@/components/author/StoryForm'
import { previewUrl } from '@/server/preview-url'
import { getAuthorDashboard, getAuthorStory, listAuthorChapters } from '@/server/services/author'
import { requireViewer } from '@/server/session'
import { listGenres } from '@/server/services/stories'

export const metadata = { title: 'Sửa truyện · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const viewer = await requireViewer(`/tac-gia/truyen/${id}/sua`, 'author')
  const [initial, genres, { image }, chapters] = await Promise.all([getAuthorStory(id, viewer), listGenres(), getAuthorDashboard(viewer), listAuthorChapters(id, viewer, { pageSize: 1 })])
  return (
    <div className="container-page">
      <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: initial.title, href: `/tac-gia/truyen/${id}` }, { label: 'Sửa thông tin' }]} />
      <h1 className="pt-2 text-xl font-extrabold tracking-tight md:text-2xl">Sửa thông tin truyện</h1>
      <StoryForm genres={genres} storyId={id} initial={initial} coverUrl={initial.coverKey && previewUrl(initial.coverKey)} imageRemaining={image.limitBytes - image.usedBytes} typeLocked={chapters.total > 0} />
    </div>
  )
}
