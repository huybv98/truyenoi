'use client'

import { ArrowCounterClockwise, Pause, Play, X } from '@phosphor-icons/react'
import { LISTEN_ERROR, SKIP_SEC } from '@truyenoi/api/listen'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef } from 'react'
import { Cover } from '@/components/story/Cover'
import { useBottomChrome } from '@/lib/use-bottom-chrome'
import { isAuthPath, isListenPath, useListenSession, type NowPlaying, type Session } from './ListenSession'

const btn = 'flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ac'

// The app-wide player's small bar (spec 2026-12-20-trinh-phat-nho 5.4): everywhere but the listen screen and sign-in pages.
// onListenPath: the one a page renders itself when it stands at the listen screen's address without that screen, so the sound
// can still be stopped. It comes with that page, so it never flashes while a real listen screen is on its way.
export function MiniPlayer({ onListenPath = false }: { onListenPath?: boolean }) {
  const s = useListenSession()
  const pathname = usePathname()
  if (!s.nowPlaying || isListenPath(pathname) !== onListenPath || isAuthPath(pathname)) return null
  return <Bar s={s} np={s.nowPlaying} />
}

function Bar({ s, np }: { s: Session; np: NowPlaying }) {
  const ref = useRef<HTMLElement>(null)
  useBottomChrome(ref, '--mini-player-h')
  const pct = np.audio.durationSec > 0 ? Math.min(100, (s.time / np.audio.durationSec) * 100) : 0
  return (
    <section
      ref={ref} aria-label="Trình phát nhỏ"
      className="fixed inset-x-0 z-40 border-t border-line bg-sf text-fg shadow-3"
      // Above BottomNav when a page shows it; otherwise it takes the bottom safe area itself.
      style={{ bottom: 'var(--bottom-chrome, 0px)', paddingBottom: 'max(0px, calc(env(safe-area-inset-bottom) - var(--bottom-chrome, 0px)))' }}
    >
      <div className="h-0.5 bg-bd" aria-hidden><div className="h-full bg-ac" style={{ width: `${pct}%` }} /></div>
      <div className="container-page flex items-center gap-1 py-1.5">
        <Link href={`/truyen/${np.slug}/nghe/${np.n}`} aria-label="Mở màn nghe" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-ac">
          <Cover src={np.coverUrl} className="w-8 shrink-0 rounded-md shadow-none" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{np.storyTitle}</span>
            <span className="block truncate text-xs text-mu">Chương {np.n}: {np.chapterTitle}</span>
          </span>
        </Link>
        <button type="button" aria-label={`Lùi ${SKIP_SEC} giây`} onClick={() => s.seek(s.time - SKIP_SEC)} className={btn}><ArrowCounterClockwise size={20} aria-hidden /></button>
        <button type="button" aria-label={s.playing ? 'Tạm dừng' : 'Phát'} onClick={s.toggle} className={btn}>
          {s.playing ? <Pause size={22} weight="fill" aria-hidden /> : <Play size={22} weight="fill" aria-hidden />}
        </button>
        <button type="button" aria-label="Đóng trình phát" onClick={s.close} className={btn}><X size={20} aria-hidden /></button>
      </div>
      {/* Always mounted so the polite announcement fires when the text appears. */}
      <p role="status" className="container-page text-xs text-mu empty:hidden">{s.buffering && !s.failed ? 'Đang tải…' : ''}</p>
      {(s.failed || s.nextError) && (
        <p role="alert" className="container-page pb-1 text-xs text-destructive">{s.failed ? LISTEN_ERROR.audio : LISTEN_ERROR.next}</p>
      )}
    </section>
  )
}
