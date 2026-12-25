'use client'

import { ArrowCounterClockwise, ArrowClockwise, CaretLeft, ChatCircle, Flag, List, Pause, Play, SkipBack, SkipForward, Timer as TimerIcon } from '@phosphor-icons/react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Cover } from '@/components/story/Cover'
import { ChapterReportForm } from '@/components/reader/ChapterReportForm'
import { ReaderPanel } from '@/components/reader/ReaderShell'
import { Slider } from '@/components/ui/slider'
import type { ChapterAudio } from '@truyenoi/api/types'
import { formatDuration } from '@truyenoi/api/format'
import { ListenToc } from './ListenToc'
import { LISTEN_ERROR, nextRate, nextTimer, SKIP_SEC, TIMER_LABEL } from '@truyenoi/api/listen'
import { useListenSession } from './ListenSession'

interface Props {
  slug: string; storyTitle: string; coverUrl: string; total: number; n: number; chapterTitle: string
  audio: ChapterAudio; prevN: number | null; nextN: number | null; isLoggedIn: boolean; startSec: number
}

const ctl = 'flex size-12 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-40'
const pill = 'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-sf px-3.5 text-body font-semibold text-mu shadow-1 focus-visible:outline-2 focus-visible:outline-ac'

export function AudioPlayer({ slug, storyTitle, coverUrl, total, n, chapterTitle, audio, prevN, nextN, isLoggedIn, startSec }: Props) {
  const s = useListenSession()
  const { rate, setRate, timer, setTimer, start, seek, toggle, goChapter } = s
  const [toc, setToc] = useState(false)
  const [reporting, setReporting] = useState(false)
  // The screen hands its chapter to the app-wide session; a chapter already playing keeps its place.
  useEffect(() => {
    start({ slug, storyTitle, coverUrl, total, n, chapterTitle, audio, prevN, nextN, isLoggedIn }, { startSec })
  }, [start, slug, storyTitle, coverUrl, total, n, chapterTitle, audio, prevN, nextN, isLoggedIn, startSec])
  // Until the session has taken this chapter (first render), show the screen's own starting state.
  const mine = s.nowPlaying?.slug === slug && s.nowPlaying.n === n
  const playing = mine && s.playing
  const time = mine ? s.time : startSec
  const buffering = mine && s.buffering
  const failed = mine && s.failed
  const go = (to: number | null) => goChapter(to)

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
        <p role="status" className="text-body text-mu">{buffering && !failed ? 'Đang tải…' : ''}</p>
        {failed && <p role="alert" className="text-body text-destructive">{LISTEN_ERROR.audio}</p>}
        <div className="mt-4 w-full">
          <Slider aria-label="Tua audio" className="min-h-11" min={0} max={audio.durationSec} step={1} value={[Math.min(time, audio.durationSec)]} onValueChange={([v]) => seek(v)} />
          <div className="mt-2 flex justify-between text-xs text-mu"><span>{formatDuration(time)}</span><span>{formatDuration(audio.durationSec)}</span></div>
        </div>
        <div className="mt-2 flex items-center gap-1">
          <button type="button" aria-label="Chương trước" disabled={prevN === null} onClick={() => go(prevN)} className={ctl}><SkipBack size={22} aria-hidden /></button>
          <button type="button" aria-label={`Lùi ${SKIP_SEC} giây`} onClick={() => seek(time - SKIP_SEC)} className={ctl}><ArrowCounterClockwise size={28} aria-hidden /></button>
          <button
            type="button" aria-label={playing ? 'Tạm dừng' : 'Phát'}
            onClick={toggle}
            className="flex size-16 items-center justify-center rounded-full bg-acb text-white shadow-btn transition-transform duration-150 ease-spring active:scale-97 motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac"
          >
            {playing ? <Pause size={28} weight="fill" aria-hidden /> : <Play size={28} weight="fill" aria-hidden />}
          </button>
          <button type="button" aria-label={`Tới ${SKIP_SEC} giây`} onClick={() => seek(time + SKIP_SEC)} className={ctl}><ArrowClockwise size={28} aria-hidden /></button>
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
