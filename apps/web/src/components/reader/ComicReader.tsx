'use client'

import { ChatCircle, Flag, GearSix, List } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useCallback, useState, type CSSProperties } from 'react'
import type { Chapter, ReaderSettings } from '@truyenoi/api/types'
import { useHydrated } from '@/lib/use-hydrated'
import { useMediaQuery } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'
import { ChapterEndNav } from './ChapterEndNav'
import { ComicPager } from './ComicPager'
import { ComicSettingsPanel } from './ComicSettingsPanel'
import { CBG, COMIC_WIDTHS, type ReadResume } from '@truyenoi/api/reader-settings'
import { useComicSettings } from './readerSettings'
import { ReaderPanel, ReaderShell, type ToolItem } from './ReaderShell'
import { ChapterReportForm } from './ChapterReportForm'
import { TocPanel } from './TocPanel'
import { useChapterChain } from './useChapterChain'
import { useChapterUrlSync } from './useChapterUrlSync'
import { useNextPrefetch } from './useNextPrefetch'
import { useReadProgress } from './useReadProgress'
import { useScrollPlace } from './useScrollPlace'

type ComicChapter = Extract<Chapter, { kind: 'comic' }>
type Panel = 'toc' | 'settings' | 'report' | null

// account: the viewer's synced reader settings, so the server render already uses them (page mode included).
// resume: where "Đọc tiếp" left off in `first` (a share in scroll mode, a page in page mode).
export function ComicReader({ slug, first, total, isLoggedIn, account, resume = null }: {
  slug: string; first: ComicChapter; total: number; isLoggedIn: boolean; account: ReaderSettings | null; resume?: ReadResume | null
}) {
  const router = useRouter()
  const isWeb = useMediaQuery('(min-width: 768px)')
  const hydrated = useHydrated()
  const [settings, update] = useComicSettings(account, isLoggedIn)
  const [panel, setPanel] = useState<Panel>(null)
  const paged = settings.mode === 'page'
  // Bumped by a TOC jump to the chapter already open, so page mode goes back to its first page.
  const [epoch, setEpoch] = useState(0)
  const { chapters, currentN, atEnd, sentinelRef, loading, error, retry, reset } = useChapterChain(slug, first, total, hydrated && !isWeb && !paged)
  const shown = (isWeb ? chapters.slice(0, 1) : chapters).filter((c): c is ComicChapter => c.kind === 'comic')
  const current = isWeb ? first.n : currentN
  const cur = shown.find((c) => c.n === current) ?? first
  const setPlace = useReadProgress(slug, current, isLoggedIn)
  useScrollPlace(first.n, current, !paged, resume?.offset ?? null, setPlace)
  const onPage = useCallback((page: number) => setPlace({ page }), [setPlace])
  // Page mode prefetches on its own. 'save' stops the list's observer, and switching back re-attaches it to the remounted list.
  const { urls: prefetch, ref: prefetchRef } = useNextPrefetch(slug, shown, paged ? 'save' : settings.quality)

  useChapterUrlSync(slug, currentN, hydrated && !isWeb)

  const { bg, fg } = CBG[settings.bg]
  const open = (p: Panel) => () => setPanel((x) => (x === p ? null : p))
  const tools: ToolItem[] = [
    { key: 'toc', label: 'Mục lục', icon: <List size={20} aria-hidden />, onSelect: open('toc') },
    { key: 'settings', label: 'Cài đặt đọc', icon: <GearSix size={20} aria-hidden />, onSelect: open('settings') },
    { key: 'comments', label: 'Bình luận', icon: <ChatCircle size={20} aria-hidden />, onSelect: () => router.push(`/truyen/${slug}/binh-luan?chapter=${current}`) },
    { key: 'report', label: 'Báo lỗi', icon: <Flag size={20} aria-hidden />, onSelect: open('report') },
  ]
  const close = () => setPanel(null)
  const panels = panel && (
    <ReaderPanel title={panel === 'toc' ? 'Mục lục' : panel === 'report' ? 'Báo lỗi chương' : 'Cài đặt đọc'} onClose={close}>
      {panel === 'toc' ? <TocPanel slug={slug} current={current} total={total} onClose={close} onJump={(n) => { if (n === first.n) { reset(); setEpoch((e) => e + 1) } }} /> : panel === 'report' ? <ChapterReportForm key={current} slug={slug} n={current} isLoggedIn={isLoggedIn} /> : <ComicSettingsPanel settings={settings} onChange={update} />}
    </ReaderPanel>
  )

  // On the app the chain may have moved on: page mode opens the chapter in view.
  if (paged) return <ComicPager key={`${cur.n}-${epoch}`} slug={slug} chapter={cur} total={total} settings={settings} startPage={epoch === 0 && cur.n === first.n ? resume?.page ?? null : null} onPage={onPage} shell={{ backHref: `/truyen/${slug}`, tools, panels, bg, fg }} />
  return (
    <ReaderShell
      title={`Chương ${cur.n}: ${cur.title}`} progressText={`Chương ${current}/${total} · ${Math.round((current / total) * 100)}%`}
      backHref={`/truyen/${slug}`} tools={tools} panels={panels} bg={bg} fg={fg}
    >
      {prefetch.map((href) => <link key={href} rel="prefetch" as="image" href={href} />)}
      <div ref={prefetchRef} style={{ '--rw': COMIC_WIDTHS[settings.width] } as CSSProperties} className="mx-auto w-full md:max-w-(--rw)">
        {shown.map((c) => (
          <section key={c.n} data-n={c.n}>
            <h2 className="sr-only">Chương {c.n}: {c.title}</h2>
            {c.pages.map((p, i) => (
              <div key={i} data-testid="comic-page" className={cn(settings.gap && 'mb-2')}>
                {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimized by project rule */}
                <img src={p.url} width={p.width} height={p.height} loading="lazy" decoding="async" alt={`Chương ${c.n}, trang ${i + 1}`} className="block h-auto w-full" />
              </div>
            ))}
            {!isWeb && c.nextN !== null && <div className="my-6 border-t border-current/20 pt-3 text-center text-body opacity-70">Hết chương {c.n}</div>}
          </section>
        ))}
        {isWeb ? (
          <div className="px-4 pb-8"><ChapterEndNav slug={slug} chapter={first} isLoggedIn={isLoggedIn} /></div>
        ) : (
          <div ref={sentinelRef} className="pb-24 text-center text-body">
            {atEnd && <p className="opacity-70">Bạn đã đọc tới chương mới nhất</p>}
            {loading && <p role="status" className="opacity-70">Đang tải chương tiếp theo…</p>}
            {error && (
              <p role="alert">Không tải được chương tiếp theo. <button type="button" onClick={() => void retry()} className="min-h-11 px-2 underline focus-visible:outline-2 focus-visible:outline-ac">Thử lại</button></p>
            )}
          </div>
        )}
      </div>
    </ReaderShell>
  )
}
