'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { chapterListItemSchema, paginated } from '@truyenoi/api/schemas'
import type { ChapterListItem, Paginated } from '@truyenoi/api/types'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 50
const pageSchema = paginated(chapterListItemSchema)
const nav = 'min-h-11 rounded-lg border border-bd bg-sf px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-40 md:min-h-8 md:pointer-coarse:min-h-11'

export function TocPanel({ slug, current, total, onClose, onJump }: { slug: string; current: number; total: number; onClose: () => void; onJump?: (n: number) => void }) {
  const router = useRouter()
  const [page, setPage] = useState(Math.ceil(current / PAGE_SIZE))
  // The panel stays open while the reader moves on; follow the chapter being read.
  const [seen, setSeen] = useState(current)
  if (seen !== current) { setSeen(current); setPage(Math.ceil(current / PAGE_SIZE)) }
  const [data, setData] = useState<{ page: number; res: Paginated<ChapterListItem> } | null>(null)
  const [failed, setFailed] = useState(false)
  const [jump, setJump] = useState('')

  useEffect(() => {
    let live = true
    apiFetch(`/api/v1/stories/${slug}/chapters?page=${page}&pageSize=${PAGE_SIZE}`, pageSchema)
      .then((res) => { if (live) { setData({ page, res }); setFailed(false) } })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [slug, page])

  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const go = (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(jump)
    if (Number.isInteger(n) && n >= 1 && n <= total) { onJump?.(n); onClose(); router.push(`/truyen/${slug}/chuong/${n}`) }
  }
  return (
    <div>
      <form onSubmit={go} className="mb-2 flex gap-2">
        <input
          type="number" min={1} max={total} value={jump} onChange={(e) => setJump(e.target.value)} aria-label="Số chương"
          placeholder={`Đi tới chương (1–${total})`}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-bd bg-sf px-3 text-sm focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11"
        />
        <button type="submit" className={nav}>Đi</button>
      </form>
      {failed && <p role="alert" className="py-2 text-sm text-mu">Không tải được danh sách chương.</p>}
      <div>
        {data?.res.items.map((c) => (
          <Link
            key={c.n} href={`/truyen/${slug}/chuong/${c.n}`} onClick={() => { onJump?.(c.n); onClose() }} aria-current={c.n === current ? 'true' : undefined}
            className={cn('flex min-h-11 items-center border-b border-bd text-sm focus-visible:outline-2 focus-visible:outline-ac md:min-h-9 md:pointer-coarse:min-h-11', c.n === current && 'font-semibold text-ac')}
          >
            <span className="truncate">Chương {c.n}: {c.title}</span>
          </Link>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" className={nav} disabled={page <= 1} onClick={() => setPage(page - 1)}>Trang trước</button>
        <span className="text-xs text-mu">{page}/{lastPage}</span>
        <button type="button" className={nav} disabled={page >= lastPage} onClick={() => setPage(page + 1)}>Trang sau</button>
      </div>
    </div>
  )
}
