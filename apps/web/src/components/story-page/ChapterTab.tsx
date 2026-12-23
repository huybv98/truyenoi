'use client'

import { ArrowsDownUp, Lock, MagnifyingGlass } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { chapterListItemSchema, paginated } from '@truyenoi/api/schemas'
import type { ChapterListItem, Paginated, ReadMode } from '@truyenoi/api/types'
import { timeAgo } from '@truyenoi/api/format'
import { cn } from '@/lib/utils'
import { Pager } from './Pager'

const PAGE_SIZE = 50
// Spec C 6.8: chapters sit in one card; rows are split by hairlines, so the first row (each column on web) has none.
const LIST = 'grid overflow-hidden rounded-2xl border border-line bg-sf shadow-3 md:grid-cols-2 md:gap-x-6 [&>*:first-child]:border-t-0 md:[&>*:nth-child(2)]:border-t-0'
const pageSchema = paginated(chapterListItemSchema)

type Params = { q: string; sort: 'asc' | 'desc'; page: number }
const isDefault = (p: Params) => p.q.trim() === '' && p.sort === 'asc' && p.page === 1

function Row({ c, slug, mode, current, now }: { c: ChapterListItem; slug: string; mode: ReadMode; current: number | null; now: Date }) {
  const verb = mode === 'listen' ? 'nghe' : 'đọc'
  const cur = current !== null && c.n === current
  const read = current !== null && c.n < current
  return (
    <Link
      data-testid="chapter-row"
      // Audio has gaps: a chapter without narration has no listen page (404), so it opens in the reader instead.
      href={`/truyen/${slug}/${mode === 'listen' && c.hasAudio ? 'nghe' : 'chuong'}/${c.n}`}
      aria-current={cur ? 'true' : undefined}
      className={cn('flex min-h-11 items-center justify-between gap-3 border-t border-bd px-3 py-2 focus-visible:outline-2 focus-visible:outline-ac', cur && 'font-semibold text-ac', read && 'opacity-60')}
    >
      <span className="min-w-0 truncate">Chương {c.n}: {c.title}{cur && ` · đang ${verb}`}</span>
      <span className="inline-flex flex-none items-center gap-1 text-body whitespace-nowrap text-mu">
        {c.locked ? <><Lock size={13} aria-hidden />{c.priceCoins} xu</> : read ? `Đã ${verb}` : timeAgo(c.publishedAt, now)}
      </span>
    </Link>
  )
}

export function ChapterTab({ slug, initial, latest, mode, current, now }: {
  slug: string; initial: Paginated<ChapterListItem>; latest: ChapterListItem[]; mode: ReadMode; current: number | null; now: string
}) {
  const [params, setParams] = useState<Params>({ q: '', sort: 'asc', page: 1 })
  const [data, setData] = useState(initial)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(false)
  const ctrl = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); ctrl.current?.abort() }, [])
  const when = new Date(now)
  const boxRef = useRef<HTMLDivElement>(null)

  // Every change aborts the previous request, so a slow older response can never overwrite a newer one.
  // Typing is debounced so each keystroke does not hit the API.
  const change = (patch: Partial<Params>, delayMs = 0) => {
    const next = { ...params, ...patch }
    setParams(next)
    ctrl.current?.abort()
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setFailed(false)
    if (isDefault(next)) { setData(initial); setLoading(false); return }
    setLoading(true)
    const run = () => {
      timer.current = null
      const ac = new AbortController()
      ctrl.current = ac
      const sp = new URLSearchParams({ sort: next.sort, page: String(next.page), pageSize: String(PAGE_SIZE) })
      if (next.q.trim()) sp.set('q', next.q.trim())
      apiFetch(`/api/v1/stories/${slug}/chapters?${sp}`, pageSchema, { signal: ac.signal })
        .then((d) => { if (!ac.signal.aborted) { setData(d); setLoading(false) } })
        .catch(() => { if (!ac.signal.aborted) { setFailed(true); setLoading(false) } })
    }
    if (delayMs) timer.current = setTimeout(run, delayMs)
    else run()
  }

  const searching = params.q.trim() !== ''
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE))
  const goPage = (p: number) => {
    change({ page: Math.max(1, Math.min(p, pages)) })
    boxRef.current?.scrollIntoView({ block: 'start' })
  }
  const row = (c: ChapterListItem) => <Row key={c.n} c={c} slug={slug} mode={mode} current={current} now={when} />

  return (
    <div>
      <div className="pt-3.5">
        <label className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-sf px-3.5 text-mu shadow-1 focus-within:outline-2 focus-within:outline-ac">
          <MagnifyingGlass size={16} aria-hidden />
          <input
            type="search" aria-label="Tìm chương" value={params.q} placeholder="Tìm theo số chương hoặc tên chương"
            onChange={(e) => change({ q: e.target.value, page: 1 }, 300)}
            className="min-w-0 flex-1 bg-transparent py-2 text-fg outline-none placeholder:text-mu"
          />
        </label>
      </div>
      {!searching && (
        <section>
          <h2 className="pt-5 pb-1 text-base font-bold">Chương mới nhất</h2>
          <div className={LIST}>{latest.map(row)}</div>
        </section>
      )}
      <section ref={boxRef} className="scroll-mt-16" aria-busy={loading}>
        <div className="flex items-center justify-between pt-5 pb-1">
          <h2 className="text-base font-bold">{searching ? `Kết quả tìm kiếm (${data.total})` : 'Danh sách chương'}</h2>
          <button
            type="button" onClick={() => change({ sort: params.sort === 'asc' ? 'desc' : 'asc', page: 1 })}
            className="inline-flex min-h-11 items-center gap-1 text-body font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac md:min-h-9 md:pointer-coarse:min-h-11"
          >
            <ArrowsDownUp size={15} aria-hidden />{params.sort === 'asc' ? 'Mới nhất' : 'Cũ nhất'}
          </button>
        </div>
        {/* The only live region: announces loading, errors and result changes without re-reading the whole list. */}
        <p role="status" className={cn('text-body text-mu', !loading && !failed && 'sr-only')}>
          {loading ? 'Đang tải…' : failed ? 'Không tải được danh sách chương, vui lòng thử lại.' : searching ? `Tìm thấy ${data.total} chương` : ''}
        </p>
        {data.items.length ? <div className={LIST}>{data.items.map(row)}</div>
          : !failed && <p className="pt-3 text-mu">Không tìm thấy chương phù hợp.</p>}
        {pages > 1 && <Pager page={params.page} pages={pages} onGo={goPage} />}
      </section>
    </div>
  )
}
