'use client'

import { CaretLeft, CaretRight, ChatCircle, List, Moon, Sun } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import type { Chapter } from '@/lib/api/types'
import { useMediaQuery } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'
import { RBG, useTextSettings, WIDTHS, type TextSettings } from './readerSettings'
import { ReaderPanel, ReaderShell, type ToolItem } from './ReaderShell'
import { TextSettingsPanel } from './TextSettingsPanel'
import { TocPanel } from './TocPanel'
import { useChapterChain } from './useChapterChain'
import { useReadProgress } from './useReadProgress'

type TextChapter = Extract<Chapter, { kind: 'text' }>
type Panel = 'toc' | 'text' | null

const navBtn = 'inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-current/30 px-4 text-sm focus-visible:outline-2 focus-visible:outline-ac'

function NavLink({ href, disabled, children }: { href: string | null; disabled: string; children: React.ReactNode }) {
  return href ? <Link href={href} className={navBtn}>{children}</Link> : <button type="button" disabled className={cn(navBtn, 'opacity-40')} aria-label={disabled}>{children}</button>
}

export function TextReader({ slug, first, total, isLoggedIn }: { slug: string; first: TextChapter; total: number; isLoggedIn: boolean }) {
  const router = useRouter()
  const isWeb = useMediaQuery('(min-width: 768px)')
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false)
  const [settings, update] = useTextSettings()
  const [panel, setPanel] = useState<Panel>(null)
  const [lastLight, setLastLight] = useState<TextSettings['bg']>('paper')
  const { chapters, currentN, atEnd, sentinelRef, loading, error, retry } = useChapterChain(slug, first, total, hydrated && !isWeb)
  const shown = (isWeb ? chapters.slice(0, 1) : chapters).filter((c): c is TextChapter => c.kind === 'text')
  const current = isWeb ? first.n : currentN
  const cur = shown.find((c) => c.n === current) ?? first
  useReadProgress(slug, current, isLoggedIn)

  // Silent URL sync so a refresh resumes at the chapter being read.
  useEffect(() => {
    if (hydrated && !isWeb) window.history.replaceState(null, '', `/truyen/${slug}/chuong/${currentN}`)
  }, [hydrated, isWeb, currentN, slug])

  const { bg, fg } = RBG[settings.bg]
  const dark = settings.bg === 'black'
  const open = (p: Panel) => () => setPanel((x) => (x === p ? null : p))
  const tools: ToolItem[] = [
    { key: 'toc', label: 'Mục lục', icon: <List size={20} aria-hidden />, onSelect: open('toc') },
    { key: 'text', label: 'Chữ và màu', icon: <span aria-hidden className="text-[17px] leading-5 font-semibold">Aa</span>, onSelect: open('text') },
    {
      key: 'bg', label: dark ? 'Nền sáng' : 'Nền tối', icon: dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />,
      onSelect: () => { if (dark) update({ bg: lastLight }); else { setLastLight(settings.bg); update({ bg: 'black' }) } },
    },
    { key: 'comments', label: 'Bình luận', icon: <ChatCircle size={20} aria-hidden />, onSelect: () => router.push(`/truyen/${slug}/binh-luan?chapter=${current}`) },
  ]
  const close = () => setPanel(null)
  const panels = panel && (
    <ReaderPanel title={panel === 'toc' ? 'Mục lục' : 'Chữ và màu'} onClose={close}>
      {panel === 'toc' ? <TocPanel slug={slug} current={current} total={total} onClose={close} /> : <TextSettingsPanel settings={settings} onChange={update} />}
    </ReaderPanel>
  )

  const style = { fontSize: settings.fontSize, lineHeight: settings.lineHeight, '--rw': WIDTHS[settings.width] } as CSSProperties
  return (
    <ReaderShell
      title={`Chương ${cur.n}: ${cur.title}`} progressText={`Chương ${current}/${total} · ${Math.round((current / total) * 100)}%`}
      backHref={`/truyen/${slug}`} tools={tools} panels={panels} bg={bg} fg={fg}
    >
      <article data-testid="reader-article" style={style} className={cn('mx-auto w-full px-4 py-6 md:max-w-(--rw) md:px-6', settings.font === 'serif' ? 'font-serif' : 'font-sans')}>
        {shown.map((c) => (
          <section key={c.n} data-n={c.n} className="mb-6">
            <h2 className="mb-4 text-[1.2em] font-bold">Chương {c.n}: {c.title}</h2>
            {c.paragraphs.map((p, i) => <p key={i} className="mb-[0.8em] md:text-justify">{p}</p>)}
            {!isWeb && c.nextN !== null && <div className="my-6 border-t border-current/20 pt-3 text-center text-[13px] opacity-70">Hết chương {c.n}</div>}
          </section>
        ))}
        {isWeb ? (
          <div className="mt-8 font-sans text-sm">
            <div className="flex justify-between gap-3">
              <NavLink href={first.prevN === null ? null : `/truyen/${slug}/chuong/${first.prevN}`} disabled="Chương trước"><CaretLeft size={16} aria-hidden />Chương trước</NavLink>
              <NavLink href={first.nextN === null ? null : `/truyen/${slug}/chuong/${first.nextN}`} disabled="Chương sau">Chương sau<CaretRight size={16} aria-hidden /></NavLink>
            </div>
            <Link href={`/truyen/${slug}/binh-luan?chapter=${first.n}`} className={cn(navBtn, 'mt-4 flex w-full justify-start')}>
              <ChatCircle size={18} aria-hidden />Bình luận chương {first.n} ({first.commentCount})
            </Link>
          </div>
        ) : (
          <div ref={sentinelRef} className="pb-24 text-center text-[13px]">
            {atEnd && <p className="opacity-70">Bạn đã đọc tới chương mới nhất</p>}
            {loading && <p role="status" className="opacity-70">Đang tải chương tiếp theo…</p>}
            {error && (
              <p role="alert">Không tải được chương tiếp theo. <button type="button" onClick={() => void retry()} className="min-h-11 px-2 underline focus-visible:outline-2 focus-visible:outline-ac">Thử lại</button></p>
            )}
          </div>
        )}
      </article>
    </ReaderShell>
  )
}
