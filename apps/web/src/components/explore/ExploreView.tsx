'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { CaretDown, FunnelSimple, MagnifyingGlass, Rows, SquaresFour } from '@phosphor-icons/react/dist/ssr'
import { BottomSheet } from '@/components/common/BottomSheet'
import { Segmented } from '@/components/common/Segmented'
import { StoryCardSkeleton, StoryRowSkeleton } from '@/components/common/Skeleton'
import { StoryGridItem } from '@/components/story/StoryGridItem'
import { StoryListItem } from '@/components/story/StoryListItem'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@truyenoi/api/client'
import { paginated, storySummarySchema } from '@truyenoi/api/schemas'
import type { Genre, Paginated, Period, StoryQuery, StorySummary } from '@truyenoi/api/types'
import { PRESETS, toSearchParams, type ListKey } from '@truyenoi/api/story-query'
import { useMediaQuery } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'
import { PAGE_SIZE, type View } from './config'
import { ActiveChips, activeFilterCount } from './ActiveChips'
import { EmptySearch } from './EmptySearch'
import { FilterPanel, SORTS } from './FilterPanel'
import { ListMenuSheet } from './ListMenuSheet'

// About two app pages of story cards (20 rows of ~166px each) ahead of the viewport.
const PREFETCH_MARGIN = '7000px'
const NEAR_MARGIN = '400px'
const pageSchema = paginated(storySummarySchema)

// Everything except page, pageSize and the search text, in a stable order.
const sig = (q: StoryQuery) => {
  const sp = toSearchParams({ ...q, q: undefined, page: undefined, pageSize: undefined })
  sp.sort()
  return sp.toString()
}

// `list` stays in the URL only while the filters still equal that preset; otherwise the server would re-apply the preset over the user's changes.
function buildUrl(q: StoryQuery, list: ListKey | undefined, view: View): string {
  const sp = toSearchParams({ ...q, page: undefined, pageSize: undefined })
  if (list && sig(q) === sig(PRESETS[list].query)) sp.set('list', list)
  if (view === 'grid') sp.set('view', 'grid')
  const s = sp.toString()
  return s ? `/kham-pha?${s}` : '/kham-pha'
}

const PERIODS: { value: Period | 'all'; label: string }[] = [
  { value: 'day', label: 'Ngày' }, { value: 'week', label: 'Tuần' }, { value: 'month', label: 'Tháng' }, { value: 'all', label: 'Tất cả' },
]

const iconBtn = 'inline-flex size-11 items-center justify-center rounded-lg text-mu focus-visible:outline-2 focus-visible:outline-ac md:size-9 md:pointer-coarse:size-11'

export function ExploreView({ initial, query, list, title, view, genres, now }: {
  initial: Paginated<StorySummary>; query: StoryQuery; list?: ListKey; title: string; view: View; genres: Genre[]; now: string
}) {
  const router = useRouter()
  const isWeb = useMediaQuery('(min-width: 768px)')
  const [pending, startTransition] = useTransition()

  // Server props are the source of truth; reset local state whenever the server sends a new page 1.
  const [src, setSrc] = useState(initial)
  const [q, setQ] = useState(query)
  const [extra, setExtra] = useState<StorySummary[]>([])
  const [more, setMore] = useState({ page: initial.page, hasMore: initial.hasMore })
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [panelKey, setPanelKey] = useState(0)
  // URLs we replaced to and have not yet seen a page 1 for. Replies come in order, so a reply that matches
  // an entry with newer entries behind it answers an older edit and must not undo the newer optimistic state.
  const [sentQueue, setSentQueue] = useState<string[]>([])
  const [staleReply, setStaleReply] = useState(false)
  if (src !== initial) {
    setSrc(initial)
    setExtra([])
    setMore({ page: initial.page, hasMore: initial.hasMore })
    setFailed(false)
    const at = sentQueue.lastIndexOf(buildUrl(query, list, view))
    const stale = at >= 0 && at < sentQueue.length - 1
    setStaleReply(stale)
    setSentQueue(at >= 0 ? sentQueue.slice(at + 1) : [])
    if (!stale) {
      setQ(query)
      // Back/forward (or a link) changed the filters outside the panel; remount so its local text follows.
      if (at < 0 && toSearchParams(query).toString() !== toSearchParams(q).toString()) setPanelKey((k) => k + 1)
    }
  }

  const [text, setText] = useState(query.q ?? '')
  const [panelOpen, setPanelOpen] = useState(false)
  const [sheet, setSheet] = useState<'filter' | 'menu' | null>(null)

  // Page loads are tied to the page 1 they continue. From the moment a replace starts until the server
  // sends the new page 1, nothing may fetch or append: `gen` invalidates in-flight loads, `blocked` stops new ones.
  const ctrl = useRef<AbortController | null>(null)
  const gen = useRef(0)
  const blocked = useRef(false)
  const sentUrl = useRef(buildUrl(query, list, view))
  const replaceTo = useCallback((url: string): boolean => {
    if (url === sentUrl.current) return false
    sentUrl.current = url
    setSentQueue((qu) => [...qu, url])
    blocked.current = true
    gen.current++
    ctrl.current?.abort()
    ctrl.current = null
    setLoading(false)
    startTransition(() => router.replace(url, { scroll: false }))
    return true
  }, [router])
  // qRef is the live query: written synchronously so back-to-back updaters build on each other, not on a stale render.
  const qRef = useRef(q)
  useEffect(() => { qRef.current = q }, [q])
  const apply = useCallback((update: (q: StoryQuery) => StoryQuery): boolean => {
    const next = update(qRef.current)
    qRef.current = next
    setQ(next)
    return replaceTo(buildUrl(next, list, view))
  }, [replaceTo, list, view])

  // Debounced search; the timer ref tells the URL-sync effect below whether the user is still typing.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sentQs = useRef<(string | undefined)[]>([query.q])
  const onSearch = (v: string) => {
    setText(v)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = null
      const nq = v.trim() || undefined
      // Only a search that changes the URL gets a reply; queueing one that does not would swallow a later outside change.
      if (apply((cur) => ({ ...cur, q: nq }))) sentQs.current.push(nq)
    }, 300)
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  useEffect(() => {
    // Only an outside change (back/forward, a link) carries a value this component has not sent;
    // a late reply to one of our own searches must not overwrite what the user has typed since.
    // Replies arrive in order, so a matched value and everything sent before it is consumed.
    const i = sentQs.current.indexOf(query.q)
    if (i >= 0) sentQs.current.splice(0, i + 1)
    else setText(query.q ?? '')
  }, [query.q])

  // Infinite scroll
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // A new page 1 arrived: loading may resume against the new query.
    // A reply to an older edit leaves the newer one pending, so loading stays blocked.
    if (!staleReply) {
      blocked.current = false
      sentUrl.current = buildUrl(query, list, view)
    }
    gen.current++
    return () => { ctrl.current?.abort(); ctrl.current = null; setLoading(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per server page 1
  }, [initial])

  const loadMore = useCallback(async () => {
    if (ctrl.current || blocked.current || !more.hasMore) return
    const myGen = gen.current
    const c = new AbortController()
    ctrl.current = c
    setLoading(true)
    setFailed(false)
    try {
      const sp = toSearchParams({ ...query, page: more.page + 1, pageSize: PAGE_SIZE[view] })
      const res = await apiFetch(`/api/v1/stories?${sp}`, pageSchema, { signal: c.signal })
      if (c.signal.aborted || myGen !== gen.current) return
      setExtra((prev) => {
        const seen = new Set(prev.map((s) => s.id))
        return [...prev, ...res.items.filter((s) => !seen.has(s.id))]
      })
      setMore({ page: res.page, hasMore: res.hasMore })
    } catch {
      if (!c.signal.aborted && myGen === gen.current) setFailed(true)
    } finally {
      if (ctrl.current === c) { ctrl.current = null; setLoading(false) }
    }
  }, [more, query, view])

  // No fetch before the first user scroll (a fresh page shows exactly one page); after that prefetch ~2 app pages ahead so fast flicks do not outrun the network.
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(true)
    window.addEventListener('scroll', on, { passive: true, once: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => {
    const el = sentinel.current
    if (!el || failed || !more.hasMore || loading) return
    const io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) void loadMore() }, { rootMargin: scrolled ? PREFETCH_MARGIN : NEAR_MARGIN })
    io.observe(el)
    return () => io.disconnect()
  }, [loadMore, failed, more.hasMore, loading, scrolled])

  const items = [...src.items, ...extra]
  const sort = q.sort ?? 'updated'
  // A period only applies to the views sort; the server ignores it otherwise, so the rows must not claim it either.
  const period = sort === 'views' ? q.period : undefined
  const count = activeFilterCount(q)
  const reset = () => { setPanelKey((k) => k + 1); apply((cur) => ({ q: cur.q })) }
  const change = (update: (q: StoryQuery) => StoryQuery) => { setPanelKey((k) => k + 1); apply(update) }

  return (
    <div className="container-page pb-8">
      <div className="flex flex-col gap-2.5 pt-3.5 md:flex-row md:items-center md:justify-between md:pt-6">
        <h1 className="text-xl font-extrabold tracking-tight">
          {isWeb ? title : (
            <button type="button" aria-haspopup="dialog" aria-expanded={sheet === 'menu'} onClick={() => setSheet('menu')} className="inline-flex min-h-11 items-center gap-1 text-left font-extrabold focus-visible:outline-2 focus-visible:outline-ac">
              {title} <CaretDown size={18} aria-hidden />
            </button>
          )}
        </h1>
        <div className="flex items-center gap-1.5">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-sf px-3.5 shadow-1 focus-within:outline-2 focus-within:outline-ac md:h-9 md:pointer-coarse:h-11 md:w-80 md:flex-none">
            <MagnifyingGlass size={16} aria-hidden className="flex-none text-mu" />
            <input value={text} onChange={(e) => onSearch(e.target.value)} placeholder="Tìm theo từ khóa…" aria-label="Tìm theo từ khóa" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-mu" />
          </label>
          <button
            type="button"
            aria-label={count ? `Bộ lọc (${count})` : 'Bộ lọc'}
            aria-expanded={isWeb ? panelOpen : sheet === 'filter'}
            onClick={() => (isWeb ? setPanelOpen((o) => !o) : setSheet('filter'))}
            className={cn(iconBtn, 'relative', panelOpen && isWeb && 'bg-acs text-ac')}
          >
            <FunnelSimple size={17} aria-hidden />
            {count > 0 && <b aria-hidden className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-acb px-1 text-2xs leading-4 text-white">{count}</b>}
          </button>
          <div role="group" aria-label="Kiểu hiển thị" className="flex rounded-lg border border-line bg-sf shadow-1">
            {([['list', 'Danh sách dọc', Rows], ['grid', 'Dạng lưới', SquaresFour]] as const).map(([v, label, Icon]) => (
              <button
                key={v}
                type="button"
                aria-label={label}
                aria-pressed={view === v}
                onClick={() => { replaceTo(buildUrl(qRef.current, list, v)) }}
                className={cn(iconBtn, view === v && 'bg-acs text-ac')}
              >
                <Icon size={17} aria-hidden />
              </button>
            ))}
          </div>
        </div>
      </div>

      {isWeb && panelOpen && (
        <section aria-label="Bộ lọc" className="mx-7 mt-3.5 rounded-2xl border border-bd px-5 pt-4 pb-4">
          <FilterPanel key={panelKey} value={q} onChange={(u) => { apply(u) }} genres={genres} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={reset}>Đặt lại</Button>
            <Button onClick={() => setPanelOpen(false)}>Đóng</Button>
          </div>
        </section>
      )}

      <ActiveChips query={q} genres={genres} onChange={change} onReset={reset} />
      <div className="pt-2.5 pb-1 text-xs text-mu">
        {src.total} truyện · Sắp xếp: {SORTS.find((s) => s.value === sort)?.label}
      </div>
      {sort === 'views' && (
        <div className="pb-1 md:max-w-sm">
          <Segmented label="Xếp theo lượt đọc" options={PERIODS} value={period ?? 'all'} onChange={(v) => { apply((cur) => ({ ...cur, period: v === 'all' ? undefined : v })) }} />
        </div>
      )}

      <div aria-busy={pending} className={cn('transition-opacity', pending && 'opacity-60')}>
        {view === 'grid' ? (
          <div className="grid grid-cols-3 gap-x-3 gap-y-4 pt-2 md:grid-cols-6 md:gap-x-4 md:gap-y-6">
            {items.map((s) => <div key={s.id} data-testid="story-cell" className="min-w-0"><StoryGridItem story={s} /></div>)}
            {loading && Array.from({ length: isWeb ? 6 : 3 }, (_, i) => <StoryCardSkeleton key={`sk${i}`} />)}
          </div>
        ) : (
          <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-4">
            {items.map((s) => <div key={s.id} data-testid="story-row"><StoryListItem story={s} metaKind={sort} period={period} now={now} /></div>)}
            {loading && Array.from({ length: 2 }, (_, i) => <StoryRowSkeleton key={`sk${i}`} />)}
          </div>
        )}
      </div>

      <div ref={sentinel} className="flex min-h-16 items-center justify-center gap-2 py-4 text-body text-mu" aria-live="polite">
        {items.length === 0 ? <EmptySearch query={q} genres={genres} pending={pending} onChange={(next) => change(() => next)} onClearSearch={() => onSearch('')} />
          : failed ? (<><span>Không tải thêm được.</span><Button variant="outline" onClick={() => void loadMore()}>Thử lại</Button></>)
          : more.hasMore ? (loading ? 'Đang tải thêm…' : '')
          : `Đã hiện hết ${src.total} truyện`}
      </div>

      <ListMenuSheet open={sheet === 'menu'} onOpenChange={(o) => setSheet(o ? 'menu' : null)} genres={genres} />
      <BottomSheet open={sheet === 'filter'} onOpenChange={(o) => setSheet(o ? 'filter' : null)} title="Bộ lọc">
        {sheet === 'filter' && <FilterSheetBody initial={q} genres={genres} onApply={(next) => { change(() => next); setSheet(null) }} />}
      </BottomSheet>
    </div>
  )
}

// Draft filters: only applied by the footer button, which shows how many stories the draft matches.
function FilterSheetBody({ initial, genres, onApply }: { initial: StoryQuery; genres: Genre[]; onApply: (q: StoryQuery) => void }) {
  const [draft, setDraft] = useState(initial)
  const [key, setKey] = useState(0)
  // The count is tagged with the draft it was computed for, so a stale total is never shown for a newer draft.
  const draftKey = toSearchParams(draft).toString()
  const [counted, setCounted] = useState<{ key: string; total: number | null } | null>(null)

  useEffect(() => {
    let stale = false
    const t = setTimeout(() => {
      const sp = toSearchParams({ ...draft, page: 1, pageSize: 1 })
      apiFetch(`/api/v1/stories?${sp}`, pageSchema).then((r) => { if (!stale) setCounted({ key: draftKey, total: r.total }) }).catch(() => { if (!stale) setCounted({ key: draftKey, total: null }) })
    }, 300)
    return () => { stale = true; clearTimeout(t) }
  }, [draft, draftKey])
  const total = counted?.key === draftKey ? counted.total : undefined

  return (
    <>
      <div className="flex justify-end pb-1">
        <button type="button" onClick={() => { setDraft({ q: draft.q }); setKey((k) => k + 1) }} className="min-h-11 px-2 text-sm font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac">Đặt lại</button>
      </div>
      <FilterPanel key={key} value={draft} onChange={setDraft} genres={genres} />
      <div className="sticky bottom-0 -mx-4 bg-popover px-4 pt-2 pb-2">
        <Button size="lg" className="w-full" onClick={() => onApply(draft)}>{total === undefined ? 'Đang đếm…' : total === null ? 'Xem kết quả' : `Xem ${total} truyện`}</Button>
      </div>
    </>
  )
}
