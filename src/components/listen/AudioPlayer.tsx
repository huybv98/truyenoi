'use client'

import { ArrowCounterClockwise, ArrowClockwise, CaretLeft, ChatCircle, Flag, List, Pause, Play, SkipBack, SkipForward, Timer as TimerIcon } from '@phosphor-icons/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Cover } from '@/components/story/Cover'
import { ChapterReportForm } from '@/components/reader/ChapterReportForm'
import { ReaderPanel } from '@/components/reader/ReaderShell'
import { Slider } from '@/components/ui/slider'
import type { ChapterAudio } from '@/lib/api/types'
import { formatDuration } from '@/lib/format'
import { ListenToc } from './ListenToc'
import { afterEnded, nextRate, nextTimer, TIMER_LABEL } from './useSleepTimer'
import { useListenSession } from './ListenSession'
import { useListenProgress } from './useListenProgress'

interface Props {
  slug: string; storyTitle: string; coverUrl: string; total: number; n: number; chapterTitle: string
  audio: ChapterAudio; prevN: number | null; nextN: number | null; isLoggedIn: boolean; startSec: number
}

const ctl = 'flex size-12 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-40'
// Drops a stale autoplay intent after this long, whether or not the audio ever started.
const AUTOPLAY_GIVE_UP_MS = 15_000
const pill = 'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-sf px-3.5 text-body font-semibold text-mu shadow-1 focus-visible:outline-2 focus-visible:outline-ac'

export function AudioPlayer({ slug, storyTitle, coverUrl, total, n, chapterTitle, audio, prevN, nextN, isLoggedIn, startSec }: Props) {
  const router = useRouter()
  const { audioRef, rate, setRate, timer, setTimer, autoplayRef } = useListenSession()
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(startSec)
  const [toc, setToc] = useState(false)
  const [reporting, setReporting] = useState(false)
  // Keyed by url so a different chapter's audio starts without the previous error.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [buffering, setBuffering] = useState(false)
  // Read inside the load effect without making it reload when only the resume position changes.
  const resume = useRef({ startSec, durationSec: audio.durationSec })
  useEffect(() => { resume.current = { startSec, durationSec: audio.durationSec } })
  const { report, save } = useListenProgress(slug, n, isLoggedIn, playing)

  // The page remounts per chapter but the provider's <audio> survives, so (re)load it here.
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const onMeta = () => { const r = resume.current; if (r.startSec > 0 && r.startSec < r.durationSec) a.currentTime = r.startSec }
    a.addEventListener('loadedmetadata', onMeta, { once: true })
    a.src = audio.url
    a.load()
    let giveUp: ReturnType<typeof setTimeout> | undefined
    const clear = () => { if (autoplayRef.current === n) autoplayRef.current = null }
    if (autoplayRef.current === n) {
      // Intent is cleared once play() settles, on error, or if the audio never starts loading;
      // a rejection leaves the Phát button showing.
      a.play().catch(() => setPlaying(false)).finally(clear)
      giveUp = setTimeout(clear, AUTOPLAY_GIVE_UP_MS)
      a.addEventListener('error', clear, { once: true })
    }
    return () => { clearTimeout(giveUp); a.removeEventListener('error', clear); a.removeEventListener('loadedmetadata', onMeta) }
  }, [audioRef, autoplayRef, audio.url, n])

  const seek = (sec: number) => {
    const a = audioRef.current
    if (!a) return
    const t = Math.min(Math.max(0, sec), audio.durationSec)
    a.currentTime = t; setTime(t); report(t)
  }
  const go = (to: number | null, auto = false) => { if (to !== null) { autoplayRef.current = auto ? to : null; router.replace(`/truyen/${slug}/nghe/${to}`) } }
  const ended = () => {
    setPlaying(false); report(0); save(false)
    const r = afterEnded(n, total, timer)
    if (r.action === 'stop') { setTimer('off'); return }
    go(nextN, true)
  }

  // Listeners are attached here, not as JSX props, because the element belongs to the provider.
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const tu = () => { setTime(a.currentTime); report(a.currentTime) }
    const pl = () => setPlaying(true)
    const wait = () => setBuffering(true)
    const ready = () => setBuffering(false)
    // ended also fires pause; skip it so the finished position is not saved
    const er = () => { setPlaying(false); setBuffering(false); setFailedUrl(audio.url) }
    const pa = () => { setPlaying(false); setBuffering(false); if (!a.ended) save(false) }
    a.addEventListener('timeupdate', tu); a.addEventListener('play', pl); a.addEventListener('pause', pa); a.addEventListener('ended', ended); a.addEventListener('error', er)
    a.addEventListener('waiting', wait); a.addEventListener('playing', ready)
    return () => {
      a.removeEventListener('waiting', wait); a.removeEventListener('playing', ready)
      a.removeEventListener('error', er); a.removeEventListener('timeupdate', tu); a.removeEventListener('play', pl); a.removeEventListener('pause', pa); a.removeEventListener('ended', ended)
    }
  })

  return (
    <div className="mx-auto flex h-dvh max-w-lg flex-col bg-bg text-fg">
      <header className="flex items-center gap-1 px-2">
        <Link href={`/truyen/${slug}`} aria-label="Quay lại" className="flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ac">
          <CaretLeft size={20} aria-hidden />
        </Link>
        <div className="flex-1 text-center text-sm font-semibold">Đang nghe</div>
        <button type="button" aria-label="Danh sách chương" onClick={() => setToc(true)} className="flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ac">
          <List size={20} aria-hidden />
        </button>
      </header>
      <div className="flex flex-1 flex-col items-center gap-2 overflow-y-auto px-6 pb-6 text-center">
        <Cover src={coverUrl} className="mt-4 w-48 rounded-2xl md:w-56" />
        <h1 className="mt-3 text-lg font-extrabold tracking-tight">{storyTitle}</h1>
        <div className="text-sm">Chương {n}: {chapterTitle}</div>
        <div className="text-xs text-mu">Giọng đọc: {audio.narrator}</div>
        {/* Always mounted so the polite announcement fires when the text appears. */}
        <p role="status" className="text-body text-mu">{buffering && failedUrl !== audio.url ? 'Đang tải…' : ''}</p>
        {failedUrl === audio.url && <p role="alert" className="text-body text-destructive">Không phát được audio</p>}
        <div className="mt-4 w-full">
          <Slider aria-label="Tua audio" className="min-h-11" min={0} max={audio.durationSec} step={1} value={[Math.min(time, audio.durationSec)]} onValueChange={([v]) => seek(v)} />
          <div className="mt-2 flex justify-between text-xs text-mu"><span>{formatDuration(time)}</span><span>{formatDuration(audio.durationSec)}</span></div>
        </div>
        <div className="mt-2 flex items-center gap-1">
          <button type="button" aria-label="Chương trước" disabled={prevN === null} onClick={() => go(prevN)} className={ctl}><SkipBack size={22} aria-hidden /></button>
          <button type="button" aria-label="Lùi 15 giây" onClick={() => seek(time - 15)} className={ctl}><ArrowCounterClockwise size={28} aria-hidden /></button>
          <button
            type="button" aria-label={playing ? 'Tạm dừng' : 'Phát'}
            onClick={() => { const a = audioRef.current; if (a) { if (a.paused) a.play().catch(() => {}); else a.pause() } }}
            className="flex size-16 items-center justify-center rounded-full bg-acb text-white shadow-btn transition-transform duration-150 ease-spring active:scale-97 motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac"
          >
            {playing ? <Pause size={28} weight="fill" aria-hidden /> : <Play size={28} weight="fill" aria-hidden />}
          </button>
          <button type="button" aria-label="Tới 15 giây" onClick={() => seek(time + 15)} className={ctl}><ArrowClockwise size={28} aria-hidden /></button>
          <button type="button" aria-label="Chương sau" disabled={nextN === null} onClick={() => go(nextN)} className={ctl}><SkipForward size={22} aria-hidden /></button>
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <button type="button" className={pill} onClick={() => setRate(nextRate(rate))}>Tốc độ {rate}x</button>
          <button type="button" className={pill} onClick={() => setTimer(nextTimer(timer))}><TimerIcon size={14} aria-hidden /> Hẹn giờ: {TIMER_LABEL[timer]}</button>
          <Link href={`/truyen/${slug}/binh-luan?chapter=${n}`} className={pill}><ChatCircle size={14} aria-hidden /> Bình luận</Link>
          <button type="button" className={pill} onClick={() => setReporting(true)}><Flag size={14} aria-hidden /> Báo lỗi chương</button>
        </div>
      </div>
      {reporting && <ReaderPanel title="Báo lỗi chương" onClose={() => setReporting(false)}><ChapterReportForm key={n} slug={slug} n={n} isLoggedIn={isLoggedIn} /></ReaderPanel>}
      {toc && <ReaderPanel title={`Danh sách chương · ${total} chương`} onClose={() => setToc(false)}><ListenToc slug={slug} current={n} total={total} onClose={() => setToc(false)} /></ReaderPanel>}
    </div>
  )
}
