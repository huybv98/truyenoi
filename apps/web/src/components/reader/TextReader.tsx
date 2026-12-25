'use client'

import { ChatCircle, Flag, List, Moon, Sun } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useState, type CSSProperties } from 'react'
import { useHydrated } from '@/lib/use-hydrated'
import { useMediaQuery } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'
import type { Chapter, ReaderSettings, TextSettings } from '@truyenoi/api/types'
import type { ReadResume } from '@truyenoi/api/reader-settings'
import { RBG, WIDTHS } from '@truyenoi/api/reader-settings'
import { CHAIN_TEXT, progressText } from '@truyenoi/api/reader'
import { useTextSettings } from './readerSettings'
import { Paragraph } from './inline'
import { ChapterEndNav } from './ChapterEndNav'
import { ReaderPanel, ReaderShell, type ToolItem } from './ReaderShell'
import { TextSettingsPanel } from './TextSettingsPanel'
import { ChapterReportForm } from './ChapterReportForm'
import { TocPanel } from './TocPanel'
import { useChapterChain } from './useChapterChain'
import { useChapterUrlSync } from './useChapterUrlSync'
import { useReadProgress } from './useReadProgress'
import { useScrollPlace } from './useScrollPlace'

type TextChapter = Extract<Chapter, { kind: 'text' }>
type Panel = 'toc' | 'text' | 'report' | null

// account: the viewer's synced reader settings, so the server render already uses them. resume: where "Đọc tiếp" left off in `first`.
export function TextReader({ slug, first, total, isLoggedIn, account, resume = null }: {
  slug: string; first: TextChapter; total: number; isLoggedIn: boolean; account: ReaderSettings | null; resume?: ReadResume | null
}) {
  const router = useRouter()
  const isWeb = useMediaQuery('(min-width: 768px)')
  const hydrated = useHydrated()
  const [settings, update] = useTextSettings(account, isLoggedIn)
  const [panel, setPanel] = useState<Panel>(null)
  const [lastLight, setLastLight] = useState<TextSettings['bg']>('paper')
  const { chapters, currentN, atEnd, sentinelRef, loading, error, retry, reset } = useChapterChain(slug, first, total, hydrated && !isWeb)
  const shown = (isWeb ? chapters.slice(0, 1) : chapters).filter((c): c is TextChapter => c.kind === 'text')
  const current = isWeb ? first.n : currentN
  const cur = shown.find((c) => c.n === current) ?? first
  const setPlace = useReadProgress(slug, current, isLoggedIn)
  useScrollPlace(first.n, current, true, resume?.offset ?? null, setPlace)

  useChapterUrlSync(slug, currentN, hydrated && !isWeb)

  const { bg, fg } = RBG[settings.bg]
  const dark = settings.bg === 'black'
  const open = (p: Panel) => () => setPanel((x) => (x === p ? null : p))
  const tools: ToolItem[] = [
    { key: 'toc', label: 'Mục lục', icon: <List size={20} aria-hidden />, onSelect: open('toc') },
    { key: 'text', label: 'Chữ và màu', icon: <span aria-hidden className="text-lg leading-5 font-semibold">Aa</span>, onSelect: open('text') },
    {
      key: 'bg', label: dark ? 'Nền sáng' : 'Nền tối', icon: dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />,
      onSelect: () => { if (dark) update({ bg: lastLight }); else { setLastLight(settings.bg); update({ bg: 'black' }) } },
    },
    { key: 'comments', label: 'Bình luận', icon: <ChatCircle size={20} aria-hidden />, onSelect: () => router.push(`/truyen/${slug}/binh-luan?chapter=${current}`) },
    { key: 'report', label: 'Báo lỗi', icon: <Flag size={20} aria-hidden />, onSelect: open('report') },
  ]
  const close = () => setPanel(null)
  const panels = panel && (
    <ReaderPanel title={panel === 'toc' ? 'Mục lục' : panel === 'report' ? 'Báo lỗi chương' : 'Chữ và màu'} onClose={close}>
      {panel === 'toc' ? <TocPanel slug={slug} current={current} total={total} onClose={close} onJump={(n) => { if (n === first.n) reset() }} /> : panel === 'report' ? <ChapterReportForm key={current} slug={slug} n={current} isLoggedIn={isLoggedIn} /> : <TextSettingsPanel settings={settings} onChange={update} />}
    </ReaderPanel>
  )

  const style = { fontSize: settings.fontSize, lineHeight: settings.lineHeight, '--rw': WIDTHS[settings.width] } as CSSProperties
  return (
    <ReaderShell
      title={`Chương ${cur.n}: ${cur.title}`} progressText={progressText(current, total)}
      backHref={`/truyen/${slug}`} tools={tools} panels={panels} bg={bg} fg={fg}
    >
      <article data-testid="reader-article" style={style} className={cn('mx-auto w-full px-4 py-6 md:max-w-(--rw) md:px-6', settings.font === 'serif' ? 'font-serif' : 'font-sans')}>
        {shown.map((c) => (
          // The owner wants the text of a chapter not to be copied (2026-12-25). Only this block: comments and fields stay as they are.
          <section key={c.n} data-n={c.n} className="mb-6 select-none">
            <h2 className="mb-4 text-[1.2em] font-bold">Chương {c.n}: {c.title}</h2>
            {c.paragraphs.map((p, i) => <Paragraph key={i} text={p} className="mb-[0.8em] md:text-justify" />)}
            {!isWeb && c.nextN !== null && <div className="my-6 border-t border-current/20 pt-3 text-center text-body opacity-70">Hết chương {c.n}</div>}
          </section>
        ))}
        {isWeb ? (
          <ChapterEndNav slug={slug} chapter={first} isLoggedIn={isLoggedIn} />
        ) : (
          <div ref={sentinelRef} className="pb-24 text-center text-body">
            {atEnd && <p className="opacity-70">{CHAIN_TEXT.end}</p>}
            {loading && <p role="status" className="opacity-70">{CHAIN_TEXT.loading}</p>}
            {error && (
              <p role="alert">{CHAIN_TEXT.failed} <button type="button" onClick={() => void retry()} className="min-h-11 px-2 underline focus-visible:outline-2 focus-visible:outline-ac">Thử lại</button></p>
            )}
          </div>
        )}
      </article>
    </ReaderShell>
  )
}
