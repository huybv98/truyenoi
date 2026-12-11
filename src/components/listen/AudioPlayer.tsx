'use client'

import { ArrowCounterClockwise, ArrowClockwise, CaretLeft, ChatCircle, List, Pause, Play, SkipBack, SkipForward, Timer as TimerIcon } from '@phosphor-icons/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Cover } from '@/components/story/Cover'
import { ReaderPanel } from '@/components/reader/ReaderShell'
import { Slider } from '@/components/ui/slider'
import type { ChapterAudio } from '@/lib/api/types'
import { formatDuration } from '@/lib/format'
import { ListenToc } from './ListenToc'
import { afterEnded, nextRate, nextTimer, TIMER_LABEL, type Timer } from './useSleepTimer'
import { useListenProgress } from './useListenProgress'

interface Props {
  slug: string; storyTitle: string; coverUrl: string; total: number; n: number; chapterTitle: string
  audio: ChapterAudio; prevN: number | null; nextN: number | null; isLoggedIn: boolean; startSec: number
}

const ctl = 'flex size-12 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-40'
const pill = 'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-bd px-3 text-sm focus-visible:outline-2 focus-visible:outline-ac'

export function AudioPlayer({ slug, storyTitle, coverUrl, total, n, chapterTitle, audio, prevN, nextN, isLoggedIn, startSec }: Props) {
  const router = useRouter()
  const el = useRef<HTMLAudioElement>(null)
  const autoplay = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(startSec)
  const [rate, setRate] = useState(1)
  const [timer, setTimer] = useState<Timer>('off')
  const [toc, setToc] = useState(false)
  const [shownN, setShownN] = useState(n)
  // Same component stays mounted across chapters (keeps rate and timer), so reset per-chapter state during render.
  if (shownN !== n) { setShownN(n); setPlaying(false); setTime(startSec) }
  const { report, save } = useListenProgress(slug, n, isLoggedIn, playing)

  useEffect(() => { if (el.current) el.current.playbackRate = rate }, [rate])
  // One <audio> element for the whole session: iOS only lets an element that was started by a gesture keep playing.
  // load() is needed because mock chapters share one URL, so React would not change src.
  const loadedN = useRef(n)
  useEffect(() => {
    if (loadedN.current === n) return
    loadedN.current = n
    const a = el.current
    if (!a) return
    a.load()
    if (autoplay.current) {
      autoplay.current = false
      // A rejected play() leaves playing=false, so the Phát button shows the truth.
      a.play().catch(() => setPlaying(false))
    }
  }, [n])
  useEffect(() => {
    if (typeof timer !== 'number') return
    const id = setTimeout(() => { el.current?.pause(); setTimer('off') }, timer * 60_000)
    return () => clearTimeout(id)
  }, [timer])

  const seek = (sec: number) => {
    const a = el.current
    if (!a) return
    const t = Math.min(Math.max(0, sec), audio.durationSec)
    a.currentTime = t; setTime(t); report(t)
  }
  const go = (to: number | null, auto = false) => { if (to !== null) { autoplay.current = auto; router.replace(`/truyen/${slug}/nghe/${to}`) } }
  const ended = () => {
    setPlaying(false); report(0); save(false)
    const r = afterEnded(n, total, timer)
    if (r.action === 'stop') { setTimer('off'); return }
    go(nextN, true)
  }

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
        <Cover src={coverUrl} className="mt-4 w-48 md:w-56" />
        <h1 className="mt-3 text-lg font-bold">{storyTitle}</h1>
        <div className="text-sm">Chương {n}: {chapterTitle}</div>
        <div className="text-xs text-mu">Giọng đọc: {audio.narrator}</div>
        <audio
          ref={el} src={audio.url} preload="metadata"
          onLoadedMetadata={(e) => {
            const a = e.currentTarget
            a.playbackRate = rate
            if (startSec > 0 && startSec < audio.durationSec) a.currentTime = startSec
          }}
          onTimeUpdate={(e) => { setTime(e.currentTarget.currentTime); report(e.currentTarget.currentTime) }}
          onPlay={() => setPlaying(true)}
          // ended also fires pause; skip it so the finished position is not saved
          onPause={(e) => { setPlaying(false); if (!e.currentTarget.ended) save(false) }}
          onEnded={ended}
        />
        <div className="mt-4 w-full">
          <Slider aria-label="Tua audio" min={0} max={audio.durationSec} step={1} value={[Math.min(time, audio.durationSec)]} onValueChange={([v]) => seek(v)} />
          <div className="mt-2 flex justify-between text-xs text-mu"><span>{formatDuration(time)}</span><span>{formatDuration(audio.durationSec)}</span></div>
        </div>
        <div className="mt-2 flex items-center gap-1">
          <button type="button" aria-label="Chương trước" disabled={prevN === null} onClick={() => go(prevN)} className={ctl}><SkipBack size={22} aria-hidden /></button>
          <button type="button" aria-label="Lùi 15 giây" onClick={() => seek(time - 15)} className={ctl}><ArrowCounterClockwise size={28} aria-hidden /></button>
          <button
            type="button" aria-label={playing ? 'Tạm dừng' : 'Phát'}
            onClick={() => { const a = el.current; if (a) { if (a.paused) a.play().catch(() => {}); else a.pause() } }}
            className="flex size-16 items-center justify-center rounded-full bg-ac text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac"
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
        </div>
      </div>
      {toc && <ReaderPanel title={`Danh sách chương · ${total} chương`} onClose={() => setToc(false)}><ListenToc slug={slug} current={n} total={total} onClose={() => setToc(false)} /></ReaderPanel>}
    </div>
  )
}
