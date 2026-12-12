import { Bell, ChatCircle, Info, BookOpen } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { EmptyState } from '@/components/common/EmptyState'
import { timeAgo } from '@/lib/format'
import { listNotifications } from '@/server/services/notifications'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Thông báo · Truyện Ơi', robots: { index: false, follow: false } }

const ICON = { new_chapter: BookOpen, reply: ChatCircle, system: Info } as const

// P1: UI is built ahead of the feature; read state is not wired up yet.
export default async function Page() {
  const viewer = await requireViewer('/thong-bao')
  const items = await listNotifications(viewer.id)
  const now = new Date()
  return (
    <main className="container-page">
      <div className="max-w-xl">
        <p className="pt-3 text-xs text-mu">Tính năng P1: giao diện dựng trước, dữ liệu giả.</p>
        {items.length === 0 ? <EmptyState icon={Bell} title="Chưa có thông báo nào." /> : (
          <ul>
            {items.map((n) => {
              const Icon = ICON[n.kind]
              return (
                <li key={n.id}>
                  <Link href={n.href} className="flex min-h-11 gap-3 border-b border-bd py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ac">
                    <Icon size={22} className="mt-0.5 flex-none text-ac" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <div className={`text-[14px] leading-snug ${n.read ? 'text-mu' : 'font-semibold'}`}>{n.text}</div>
                      <div className="mt-0.5 text-xs text-mu">{timeAgo(n.createdAt, now)} trước</div>
                    </div>
                    {!n.read && <><span aria-hidden className="mt-1.5 size-2 flex-none rounded-full bg-ac" /><span className="sr-only">Chưa đọc</span></>}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </main>
  )
}
