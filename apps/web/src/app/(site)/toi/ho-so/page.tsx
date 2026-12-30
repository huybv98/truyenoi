import { DeleteAccount } from '@/components/me/DeleteAccount'
import { ProfileForm } from '@/components/me/ProfileForm'
import { isMockMode } from '@/server/repo'
import { countOwnStories } from '@/server/services/account'
import { getSavedAuthor } from '@/server/services/profile'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Sửa hồ sơ · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  const viewer = await requireViewer('/toi/ho-so')
  const canPost = viewer.role === 'author' || viewer.role === 'admin'
  return (
    <div className="container-page pb-8">
      <div className="max-w-2xl">
        {/* The app header already says "Sửa hồ sơ". */}
        <h1 className="pt-3.5 text-xl font-extrabold tracking-tight max-md:sr-only md:text-2xl">Sửa hồ sơ</h1>
        <ProfileForm name={viewer.name} avatarUrl={viewer.avatarUrl} author={canPost ? await getSavedAuthor(viewer) : undefined} />
        <DeleteAccount email={viewer.email} stories={await countOwnStories(viewer.id)} isAdmin={viewer.role === 'admin'} backend={!isMockMode()} />
      </div>
    </div>
  )
}
