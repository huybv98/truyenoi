'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { chapterListItemSchema, paginated } from '@truyenoi/api/schemas'
import type { ChapterListItem, Paginated } from '@truyenoi/api/types'
import { formatDuration } from '@truyenoi/api/format'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 50
const pageSchema = paginated(chapterListItemSchema)
const nav = 'min-h-11 rounded-lg border border-bd px-3 text-sm focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-40 md:min-h-8 md:pointer-coarse:min-h-11'

// Lists only narrated chapters of the current page of 50, with each one's length.
export function ListenToc({ slug, current, total, onClose }: { slug: string; current: number; total: number; onClose: () => void }) {
  const [page, setPage] = useState(Math.ceil(current / PAGE_SIZE))
  const [data, setData] = useState<Paginated<ChapterListItem> | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    apiFetch(`/api/v1/stories/${slug}/chapters?page=${page}&pageSize=${PAGE_SIZE}`, pageSchema)
      .then((res) => { if (live) { setData(res); setFailed(false) } })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [slug, page])
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
  return (
    <div>
      {failed && <p role="alert" className="py-2 text-sm text-mu">Không tải được danh sách chương.</p>}
      {data?.items.filter((c) => c.hasAudio).map((c) => (
        <Link
          key={c.n} href={`/truyen/${slug}/nghe/${c.n}`} onClick={onClose} aria-current={c.n === current ? 'true' : undefined}
          className={cn('flex min-h-11 items-center justify-between gap-2 border-b border-bd text-sm focus-visible:outline-2 focus-visible:outline-ac md:min-h-9 md:pointer-coarse:min-h-11', c.n === current && 'font-semibold text-ac')}
        >
          <span className="truncate">Chương {c.n}: {c.title}</span>
          <span className="flex-none text-xs text-mu">{formatDuration(c.audioDurationSec ?? 0)}</span>
        </Link>
      ))}
      <div className="mt-2 flex items-center justify-between">
        <button type="button" className={nav} disabled={page <= 1} onClick={() => setPage(page - 1)}>Trang trước</button>
        <span className="text-xs text-mu">{page}/{lastPage}</span>
        <button type="button" className={nav} disabled={page >= lastPage} onClick={() => setPage(page + 1)}>Trang sau</button>
      </div>
    </div>
  )
}
