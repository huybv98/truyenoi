import { LibraryTabs } from '@/components/library/LibraryTabs'
import { getLibrary } from '@/server/services/library'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Tủ truyện · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  const viewer = await requireViewer('/tu-truyen')
  const [reading, following] = await Promise.all([getLibrary(viewer.id, 'reading'), getLibrary(viewer.id, 'following')])
  return (
    <main className="container-page">
      <div className="max-w-3xl">
        <h1 className="sr-only">Tủ truyện</h1>
        <LibraryTabs reading={reading} following={following} />
      </div>
    </main>
  )
}
