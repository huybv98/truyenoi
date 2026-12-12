import { LibraryBrowser } from '@/components/library/LibraryBrowser'
import { LibraryTabs } from '@/components/library/LibraryTabs'
import { getLibrary } from '@/server/services/library'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Tủ truyện · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  const viewer = await requireViewer('/tu-truyen')
  const [reading, following] = await Promise.all([getLibrary(viewer.id, 'reading'), getLibrary(viewer.id, 'following')])
  // App keeps the two tabs; web gets filters and a list. Split by CSS, not a media-query hook, so the web never flashes the app layout on load.
  return (
    <main className="container-page">
      <div className="md:hidden">
        <h1 className="sr-only">Tủ truyện</h1>
        <LibraryTabs reading={reading} following={following} />
      </div>
      <div className="hidden md:block"><LibraryBrowser reading={reading} following={following} /></div>
    </main>
  )
}
