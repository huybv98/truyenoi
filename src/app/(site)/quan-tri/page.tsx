import { DuplicatesTable } from '@/components/admin/DuplicatesTable'
import { StorageUsage } from '@/components/admin/StorageUsage'
import { UsersTable } from '@/components/admin/UsersTable'
import { formatCount } from '@/lib/format'
import { getAdminOverview, listDuplicates, listUsers } from '@/server/services/admin'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Quản trị · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ searchParams }: { searchParams: Promise<{ trang?: string | string[] }> }) {
  const viewer = await requireViewer('/quan-tri', 'admin')
  const raw = (await searchParams).trang
  const page = Math.max(1, Math.floor(Number(Array.isArray(raw) ? raw[0] : raw)) || 1)
  const [overview, users, duplicates] = await Promise.all([getAdminOverview(), listUsers({ page, pageSize: 10 }), listDuplicates()])
  const stats = [[overview.users, 'Người dùng'], [overview.stories, 'Truyện'], [overview.chapters, 'Chương'], [overview.authors, 'Tác giả']] as const
  return (
    <div className="mx-auto w-full max-w-4xl pb-6">
      <h1 className="px-4 pt-3.5 text-xl font-bold">Quản trị</h1>
      <div className="mt-3.5 grid grid-cols-2 gap-2.5 px-4 md:grid-cols-4">
        {stats.map(([v, l]) => <div key={l} className="min-w-0 rounded-xl bg-sf px-3.5 py-3"><b className="block text-lg tabular-nums">{formatCount(v)}</b><span className="text-xs text-mu">{l}</span></div>)}
      </div>
      <StorageUsage usage={overview.storage} />
      <UsersTable key={page} viewerId={viewer.id} initial={users.items} page={users.page} total={users.total} pageSize={users.pageSize} hasMore={users.hasMore} />
      <DuplicatesTable items={duplicates} />
    </div>
  )
}
