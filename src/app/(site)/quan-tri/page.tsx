import { DuplicatesTable } from '@/components/admin/DuplicatesTable'
import { StorageUsage } from '@/components/admin/StorageUsage'
import { UsersTable } from '@/components/admin/UsersTable'
import { formatCount } from '@/lib/format'
import { pageParam } from '@/lib/params'
import { getAdminOverview, listDuplicates, listUsers } from '@/server/services/admin'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Quản trị · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ searchParams }: { searchParams: Promise<{ trang?: string | string[] }> }) {
  const viewer = await requireViewer('/quan-tri', 'admin')
  const raw = (await searchParams).trang
  const pageSize = 10
  const [overview, first, duplicates] = await Promise.all([getAdminOverview(), listUsers({ page: pageParam(Array.isArray(raw) ? raw[0] : raw), pageSize }), listDuplicates()])
  // A ?trang= past the end shows the last page instead of an empty table.
  const last = Math.max(1, Math.ceil(first.total / pageSize))
  const users = first.page > last ? await listUsers({ page: last, pageSize }) : first
  const page = users.page
  const stats = [[overview.users, 'Người dùng'], [overview.stories, 'Truyện'], [overview.chapters, 'Chương'], [overview.authors, 'Tác giả']] as const
  return (
    <div className="container-page pb-6">
      {/* The app header already says "Quản trị". */}
      <h1 className="pt-3.5 text-xl font-extrabold tracking-tight max-md:sr-only md:text-2xl">Quản trị</h1>
      <div className="mt-3.5 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {stats.map(([v, l]) => <div key={l} className="min-w-0 rounded-2xl border border-line bg-sf p-4 shadow-3"><b className="block text-xl font-extrabold tabular-nums md:text-2xl">{formatCount(v)}</b><span className="text-xs text-mu">{l}</span></div>)}
      </div>
      <StorageUsage usage={overview.storage} />
      <UsersTable key={page} viewerId={viewer.id} initial={users.items} page={users.page} total={users.total} pageSize={users.pageSize} hasMore={users.hasMore} />
      <DuplicatesTable items={duplicates} />
    </div>
  )
}
