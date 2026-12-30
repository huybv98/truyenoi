import { parseAuthorLabel } from '@truyenoi/api/author-name'
import { Crumbs } from '@/components/author/Crumbs'
import { StoryForm } from '@/components/author/StoryForm'
import { getAuthorDashboard } from '@/server/services/author'
import { getSavedAuthor } from '@/server/services/profile'
import { requireViewer } from '@/server/session'
import { listGenres } from '@/server/services/stories'

export const metadata = { title: 'Tạo truyện mới · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  const viewer = await requireViewer('/tac-gia/truyen/moi', 'author')
  const [genres, { image }, saved] = await Promise.all([listGenres(), getAuthorDashboard(viewer), getSavedAuthor(viewer)])
  return (
    <div className="container-page">
      <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: 'Tạo truyện mới' }]} />
      <h1 className="pt-2 text-xl font-extrabold tracking-tight md:text-2xl">Tạo truyện mới</h1>
      <StoryForm genres={genres} imageRemaining={image.limitBytes - image.usedBytes} author={saved ?? parseAuthorLabel(viewer.name)} />
    </div>
  )
}
