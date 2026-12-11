import { AuthorDashboard } from '@/components/author/AuthorDashboard'
import { getAuthorDashboard } from '@/server/services/author'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Khu tác giả · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  const viewer = await requireViewer('/tac-gia', 'author')
  return <AuthorDashboard data={await getAuthorDashboard(viewer.id)} />
}
