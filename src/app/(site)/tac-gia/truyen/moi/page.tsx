import { Crumbs } from '@/components/author/Crumbs'
import { StoryForm } from '@/components/author/StoryForm'
import { getAuthorDashboard } from '@/server/services/author'
import { requireViewer } from '@/server/session'
import { listGenres } from '@/server/services/stories'

export const metadata = { title: 'Tạo truyện mới · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  const viewer = await requireViewer('/tac-gia/truyen/moi', 'author')
  const [genres, { image }] = await Promise.all([listGenres(), getAuthorDashboard(viewer)])
  return (
    <div className="container-page">
      <div className="max-w-3xl">
        <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: 'Tạo truyện mới' }]} />
        <h1 className="pt-2 text-xl font-extrabold tracking-tight md:text-2xl">Tạo truyện mới</h1>
        <StoryForm genres={genres} imageRemaining={image.limitBytes - image.usedBytes} />
      </div>
    </div>
  )
}
