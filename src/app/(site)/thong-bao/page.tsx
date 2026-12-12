import { Bell, ChatCircle, Info, BookOpen } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { EmptyState } from '@/components/common/EmptyState'
import { timeAgo } from '@/lib/format'
import { listNotifications } from '@/server/services/notifications'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Thông báo · Truyện Ơi', robots: { index: false, follow: false } }

const ICON = { new_chapter: BookOpen, reply: ChatCircle, system: Info } as const

// Read state is not wired up yet; the backend only writes system notices (storage warnings to admins) so far.
export default async function Page() {
  const viewer = await requireViewer('/thong-bao')
  const items = await listNotifications(viewer.id)
  const now = new Date()
  return (
    <main className="container-page pb-8">
      {/* The app header already shows the screen title. */}
      <h1 className="pt-3.5 pb-3 text-xl font-extrabold tracking-tight max-md:sr-only md:text-2xl">Thông báo</h1>
      {items.length === 0 ? <EmptyState icon={Bell} title="Chưa có thông báo nào." /> : (
        <ul className="overflow-hidden rounded-2xl border border-line bg-sf shadow-3 max-md:mt-3">
          {items.map((n) => {
            const Icon = ICON[n.kind]
            return (
              <li key={n.id} className="border-t border-bd first:border-t-0">
                <Link href={n.href} className="flex min-h-11 gap-3 px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ac">
                  <Icon size={22} className="mt-0.5 flex-none text-ac" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm leading-snug ${n.read ? 'text-mu' : 'font-semibold'}`}>{n.text}</div>
                    <div className="mt-0.5 text-xs text-mu">{timeAgo(n.createdAt, now)} trước</div>
                  </div>
                  {!n.read && <><span aria-hidden className="mt-1.5 size-2 flex-none rounded-full bg-ac" /><span className="sr-only">Chưa đọc</span></>}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
