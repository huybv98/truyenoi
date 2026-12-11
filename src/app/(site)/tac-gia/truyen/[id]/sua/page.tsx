import { Crumbs } from '@/components/author/Crumbs'
import { StoryForm } from '@/components/author/StoryForm'
import { getAuthorDashboard, getAuthorStory } from '@/server/services/author'
import { requireViewer } from '@/server/session'
import { listGenres } from '@/server/services/stories'

export const metadata = { title: 'Sửa truyện · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const viewer = await requireViewer(`/tac-gia/truyen/${id}/sua`, 'author')
  const [initial, genres, { image }] = await Promise.all([getAuthorStory(id, viewer.id), listGenres(), getAuthorDashboard(viewer.id)])
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: initial.title, href: `/tac-gia/truyen/${id}` }, { label: 'Sửa thông tin' }]} />
      <h1 className="px-4 pt-2 text-xl font-bold">Sửa thông tin truyện</h1>
      <StoryForm genres={genres} storyId={id} initial={initial} imageRemaining={image.limitBytes - image.usedBytes} />
    </div>
  )
}
