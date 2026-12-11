import { Crumbs } from '@/components/author/Crumbs'
import { StoryForm } from '@/components/author/StoryForm'
import { getAuthorDashboard } from '@/server/services/author'
import { requireViewer } from '@/server/session'
import { listGenres } from '@/server/services/stories'

export const metadata = { title: 'Tạo truyện mới · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  const viewer = await requireViewer('/tac-gia/truyen/moi', 'author')
  const [genres, { image }] = await Promise.all([listGenres(), getAuthorDashboard(viewer.id)])
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: 'Tạo truyện mới' }]} />
      <h1 className="px-4 pt-2 text-xl font-bold">Tạo truyện mới</h1>
      <StoryForm genres={genres} imageRemaining={image.limitBytes - image.usedBytes} />
    </div>
  )
}
