'use client'

import { ChatCircle, GearSix, List } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import type { Chapter } from '@/lib/api/types'
import { useMediaQuery } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'
import { ChapterEndNav } from './ChapterEndNav'
import { ComicSettingsPanel } from './ComicSettingsPanel'
import { CBG, COMIC_WIDTHS, useComicSettings } from './readerSettings'
import { ReaderPanel, ReaderShell, type ToolItem } from './ReaderShell'
import { TocPanel } from './TocPanel'
import { useChapterChain } from './useChapterChain'
import { useNextPrefetch } from './useNextPrefetch'
import { useReadProgress } from './useReadProgress'

type ComicChapter = Extract<Chapter, { kind: 'comic' }>
type Panel = 'toc' | 'settings' | null

export function ComicReader({ slug, first, total, isLoggedIn }: { slug: string; first: ComicChapter; total: number; isLoggedIn: boolean }) {
  const router = useRouter()
  const isWeb = useMediaQuery('(min-width: 768px)')
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false)
  const [settings, update] = useComicSettings()
  const [panel, setPanel] = useState<Panel>(null)
  const { chapters, currentN, atEnd, sentinelRef, loading, error, retry } = useChapterChain(slug, first, total, hydrated && !isWeb)
  const shown = (isWeb ? chapters.slice(0, 1) : chapters).filter((c): c is ComicChapter => c.kind === 'comic')
  const current = isWeb ? first.n : currentN
  const cur = shown.find((c) => c.n === current) ?? first
  useReadProgress(slug, current, isLoggedIn)
  const prefetch = useNextPrefetch(slug, shown, settings.quality)

  // Silent URL sync so a refresh resumes at the chapter being read.
  useEffect(() => {
    if (hydrated && !isWeb) window.history.replaceState(null, '', `/truyen/${slug}/chuong/${currentN}`)
  }, [hydrated, isWeb, currentN, slug])

  const { bg, fg } = CBG[settings.bg]
  const open = (p: Panel) => () => setPanel((x) => (x === p ? null : p))
  const tools: ToolItem[] = [
    { key: 'toc', label: 'Mục lục', icon: <List size={20} aria-hidden />, onSelect: open('toc') },
    { key: 'settings', label: 'Cài đặt đọc', icon: <GearSix size={20} aria-hidden />, onSelect: open('settings') },
    { key: 'comments', label: 'Bình luận', icon: <ChatCircle size={20} aria-hidden />, onSelect: () => router.push(`/truyen/${slug}/binh-luan?chapter=${current}`) },
  ]
  const close = () => setPanel(null)
  const panels = panel && (
    <ReaderPanel title={panel === 'toc' ? 'Mục lục' : 'Cài đặt đọc'} onClose={close}>
      {panel === 'toc' ? <TocPanel slug={slug} current={current} total={total} onClose={close} /> : <ComicSettingsPanel settings={settings} onChange={update} />}
    </ReaderPanel>
  )

  return (
    <ReaderShell
      title={`Chương ${cur.n}: ${cur.title}`} progressText={`Chương ${current}/${total} · ${Math.round((current / total) * 100)}%`}
      backHref={`/truyen/${slug}`} tools={tools} panels={panels} bg={bg} fg={fg}
    >
      {prefetch.map((href) => <link key={href} rel="prefetch" as="image" href={href} />)}
      <div style={{ '--rw': COMIC_WIDTHS[settings.width] } as CSSProperties} className="mx-auto w-full md:max-w-(--rw)">
        {shown.map((c) => (
          <section key={c.n} data-n={c.n}>
            <h2 className="sr-only">Chương {c.n}: {c.title}</h2>
            {c.pages.map((p, i) => (
              <div key={p.url} data-testid="comic-page" className={cn(settings.gap && 'mb-2')}>
                {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimized by project rule */}
                <img src={p.url} width={p.width} height={p.height} loading="lazy" decoding="async" alt={`Chương ${c.n}, trang ${i + 1}`} className="block h-auto w-full" />
              </div>
            ))}
            {!isWeb && c.nextN !== null && <div className="my-6 border-t border-current/20 pt-3 text-center text-[13px] opacity-70">Hết chương {c.n}</div>}
          </section>
        ))}
        {isWeb ? (
          <div className="px-4 pb-8"><ChapterEndNav slug={slug} chapter={first} /></div>
        ) : (
          <div ref={sentinelRef} className="pb-24 text-center text-[13px]">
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
