'use client'

import { Bell, BookOpen, ChatCircle, Info } from '@phosphor-icons/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { EmptyState } from '@/components/common/EmptyState'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { useUnread } from '@/components/shell/unread'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@truyenoi/api/client'
import type { Notification } from '@truyenoi/api/types'
import { timeAgo } from '@truyenoi/api/format'
import { cn } from '@/lib/utils'

const ICON = { new_chapter: BookOpen, reply: ChatCircle, system: Info } as const

// Rows read in this tab. Module scope survives remounts: browser back restores the cached page with the old props.
const readHere = new Set<string>()

// now comes from the server render so "x trước" matches between server and client.
export function NotificationList({ items, now }: { items: Notification[]; now: string }) {
  const router = useRouter()
  const toast = useToast()
  const { count, setCount } = useUnread()
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const isRead = (n: Notification) => n.read || readIds.has(n.id) || readHere.has(n.id)
  const at = new Date(now)

  // Stale props (a back navigation) still say unread for a row read here: fetch fresh page and layout once,
  // so the bell count is the server's again.
  useEffect(() => {
    if (items.some((n) => !n.read && readHere.has(n.id))) router.refresh()
  }, [items, router])

  // The link still navigates; keepalive lets the PUT finish after the page is left. A failed PUT only means the row
  // shows unread again on the next load.
  const open = (n: Notification) => {
    if (isRead(n)) return
    readHere.add(n.id)
    setReadIds((s) => new Set(s).add(n.id))
    setCount((c) => Math.max(0, c - 1))
    apiFetch(`/api/v1/me/notifications/${n.id}/read`, z.undefined(), { method: 'PUT', keepalive: true }).catch(() => {})
  }

  async function readAll() {
    setBusy(true)
    try {
      await apiFetch('/api/v1/me/notifications/read', z.undefined(), { method: 'PUT' })
      setReadIds(new Set(items.map((n) => n.id)))
      setCount(0)
      router.refresh()
    } catch {
      toast(TOAST_FAILED, 'error')
    } finally {
      setBusy(false)
    }
  }

  const anyUnread = count > 0 || items.some((n) => !isRead(n))
  return (
    <>
      {/* The app header already shows the screen title; on the app the button sits alone above the list. */}
      <div className={cn('flex items-center justify-between gap-3 max-md:justify-end md:pt-3.5 md:pb-3', anyUnread && 'max-md:pt-3')}>
        <h1 className="text-xl font-extrabold tracking-tight max-md:sr-only md:text-2xl">Thông báo</h1>
        {anyUnread && <Button variant="outline" size="sm" disabled={busy} onClick={readAll}>Đánh dấu đã đọc hết</Button>}
      </div>
      {items.length === 0 ? <EmptyState icon={Bell} title="Chưa có thông báo nào." /> : (
        <ul className="overflow-hidden rounded-2xl border border-line bg-sf shadow-3 max-md:mt-3">
          {items.map((n) => {
            const Icon = ICON[n.kind]
            const read = isRead(n)
            return (
              <li key={n.id} className="border-t border-bd first:border-t-0">
                <Link href={n.href} onClick={() => open(n)} className="flex min-h-11 gap-3 px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ac">
                  <Icon size={22} className="mt-0.5 flex-none text-ac" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm leading-snug ${read ? 'text-mu' : 'font-semibold'}`}>{n.text}</div>
                    <div className="mt-0.5 text-xs text-mu">{timeAgo(n.createdAt, at)} trước</div>
                  </div>
                  {!read && <><span aria-hidden className="mt-1.5 size-2 flex-none rounded-full bg-ac" /><span className="sr-only">Chưa đọc</span></>}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
