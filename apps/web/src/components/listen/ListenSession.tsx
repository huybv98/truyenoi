'use client'

import { usePathname, useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type MutableRefObject, type ReactNode, type RefObject } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { chapterAudioWithNavSchema } from '@truyenoi/api/schemas'
import type { ChapterAudio } from '@truyenoi/api/types'
import { useListenProgress } from './useListenProgress'
import { afterEnded, type Rate, type Timer } from '@truyenoi/api/listen'

// What the one app-wide player is playing (spec 2026-12-20-trinh-phat-nho 5.1).
export interface NowPlaying {
  slug: string; storyTitle: string; coverUrl: string; total: number
  n: number; chapterTitle: string; audio: ChapterAudio; prevN: number | null; nextN: number | null
  isLoggedIn: boolean
}

export interface Session {
  audioRef: RefObject<HTMLAudioElement | null>
  nowPlaying: NowPlaying | null
  playing: boolean; time: number; buffering: boolean; failed: boolean
  // The next chapter could not be fetched while away from the listen screen (rate limit, gone, offline).
  nextError: boolean
  rate: Rate; setRate(r: Rate): void
  timer: Timer; setTimer(t: Timer): void
  // Chapter number to autoplay, set by chapter buttons / auto-next and consumed when that chapter loads.
  // Keyed by n so an intent for a chapter that 404s cannot leak into another one.
  autoplayRef: MutableRefObject<number | null>
  // Loads np unless it is already the chapter playing (same slug and n): then nothing reloads or seeks.
  start(np: NowPlaying, o: { startSec: number }): void
  seek(sec: number): void
  toggle(): void
  close(): void
  // Moves to chapter `to` of the story playing; auto marks it to start playing once loaded.
  goChapter(to: number | null, auto?: boolean): void
}

export const isListenPath = (p: string): boolean => /^\/truyen\/[^/]+\/nghe\/[^/]+$/.test(p)
const AUTH_PATHS = new Set(['/dang-nhap', '/dang-ky', '/quen-mat-khau', '/dat-lai-mat-khau'])
export const isAuthPath = (p: string): boolean => AUTH_PATHS.has(p)

const Ctx = createContext<Session | null>(null)
export const useListenSession = (): Session => {
  const s = useContext(Ctx)
  if (!s) throw new Error('useListenSession needs ListenSessionProvider')
  return s
}

// Drops a stale autoplay intent after this long, whether or not the audio ever started.
const AUTOPLAY_GIVE_UP_MS = 15_000

// Android Chrome keeps its media notification for as long as the element holds a file.
function release(a: HTMLAudioElement | null) {
  a?.pause()
  a?.removeAttribute('src')
  a?.load()
}

export function ListenSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const pathRef = useRef(pathname)
  useEffect(() => { pathRef.current = pathname })
  const [nextError, setNextError] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const autoplayRef = useRef<number | null>(null)
  const [rate, setRate] = useState<Rate>(1)
  const [timer, setTimer] = useState<Timer>('off')
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [buffering, setBuffering] = useState(false)
  // Keyed by url so a different chapter's audio starts without the previous error.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const npRef = useRef<NowPlaying | null>(null)
  useEffect(() => { npRef.current = nowPlaying })
  // Read by the load effect without making it reload when only the resume position changes.
  const startSecRef = useRef(0)
  const { report, save } = useListenProgress(nowPlaying?.slug ?? '', nowPlaying?.n ?? 0, nowPlaying?.isLoggedIn ?? false, playing)

  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    // load() resets playbackRate to the default, so set both.
    a.defaultPlaybackRate = rate; a.playbackRate = rate
  }, [rate])
  // Counts wall-clock time from the tap, pauses included, like a bedside sleep timer: it is not play time.
  useEffect(() => {
    if (typeof timer !== 'number') return
    const id = setTimeout(() => { audioRef.current?.pause(); setTimer('off') }, timer * 60_000)
    return () => clearTimeout(id)
  }, [timer])

  const url = nowPlaying?.audio.url
  const n = nowPlaying?.n
  // The <audio> element outlives every chapter, so a new chapter (or a replaced file) reloads it here.
  useEffect(() => {
    const a = audioRef.current
    if (!a || url === undefined || n === undefined) return
    const onMeta = () => {
      const s = startSecRef.current
      const d = npRef.current?.audio.durationSec ?? 0
      if (s > 0 && s < d) a.currentTime = s
    }
    a.addEventListener('loadedmetadata', onMeta, { once: true })
    a.src = url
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
  }, [url, n])

  const start = useCallback((next: NowPlaying, o: { startSec: number }) => {
    const cur = npRef.current
    if (cur && cur.slug === next.slug && cur.n === next.n) { setNowPlaying(next); return }
    // Saved before the switch, so the old story's position is never written under the new one.
    if (cur) save(true)
    // The intent is keyed by chapter number only, and another story may have the same number.
    if (cur?.slug !== next.slug) autoplayRef.current = null
    startSecRef.current = o.startSec
    npRef.current = next
    setTime(o.startSec); setFailedUrl(null); setBuffering(false); setPlaying(false); setNextError(false)
    setNowPlaying(next)
  }, [save])

  const seek = useCallback((sec: number) => {
    const a = audioRef.current
    const np = npRef.current
    if (!a || !np) return
    const t = Math.min(Math.max(0, sec), np.audio.durationSec)
    a.currentTime = t; setTime(t); report(t)
  }, [report])

  // What close() let go of. The lock screen can close the session under an open listen screen, whose play button then resumes it.
  const closedRef = useRef<{ np: NowPlaying; startSec: number } | null>(null)
  const toggle = useCallback(() => {
    const a = audioRef.current
    if (!a) return
    if (!npRef.current && closedRef.current) {
      const { np, startSec } = closedRef.current
      start(np, { startSec })
      autoplayRef.current = np.n
      return
    }
    if (a.paused) a.play().catch(() => {}); else a.pause()
  }, [start])

  const close = useCallback(() => {
    save(true)
    if (npRef.current) closedRef.current = { np: npRef.current, startSec: audioRef.current?.currentTime ?? 0 }
    npRef.current = null
    release(audioRef.current)
    // Neither may outlive the session: they would start, or stop, whatever is played next.
    autoplayRef.current = null
    setTimer('off')
    setNowPlaying(null); setPlaying(false); setBuffering(false); setFailedUrl(null); setNextError(false)
  }, [save])

  // Signing out reloads the page; this also covers the mock sign-out and any other way onto a sign-in page.
  // The session is dropped during render (React's "adjust state on a prop change"); the effect only lets go of the audio.
  const onAuth = isAuthPath(pathname)
  if (onAuth && nowPlaying) { setNowPlaying(null); setPlaying(false); setNextError(false); setFailedUrl(null) }
  useEffect(() => { if (onAuth) release(audioRef.current) }, [onAuth])

  const goChapter = useCallback((to: number | null, auto = false) => {
    const np = npRef.current
    if (to === null || !np) return
    const intent = auto ? to : null
    autoplayRef.current = intent
    // On this story's listen screen the page follows the chapter; anywhere else the player moves on in place.
    const follow = () => {
      if (!pathRef.current.startsWith(`/truyen/${np.slug}/nghe/`)) return false
      router.replace(`/truyen/${np.slug}/nghe/${to}`)
      return true
    }
    if (follow()) return
    // Opening the listen screen hands over the same chapter in a new object, so identity says nothing. Closing, or asking for
    // another chapter, changes the intent.
    const wanted = () => npRef.current?.slug === np.slug && npRef.current.n === np.n && autoplayRef.current === intent
    apiFetch(`/api/v1/stories/${np.slug}/chapters/${to}/audio`, chapterAudioWithNavSchema)
      .then(({ title, prevN, nextN, ...audio }) => {
        if (!wanted() || follow()) return
        start({ ...np, n: to, chapterTitle: title, audio, prevN, nextN }, { startSec: 0 })
      })
      .catch(() => { if (wanted()) { autoplayRef.current = null; setNextError(true) } })
  }, [router, start])

  // Listeners are re-attached each render so they always see the current chapter and timer.
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    // Letting go of a file also moves the position to 0; that is not a place to save.
    const tu = () => { if (!npRef.current) return; setTime(a.currentTime); report(a.currentTime) }
    const pl = () => setPlaying(true)
    const wait = () => setBuffering(true)
    const ready = () => setBuffering(false)
    const er = () => { setPlaying(false); setBuffering(false); setFailedUrl(npRef.current?.audio.url ?? null) }
    // ended also fires pause; skip it so the finished position is not saved
    const pa = () => { setPlaying(false); setBuffering(false); if (!a.ended) save(false) }
    const ended = () => {
      const np = npRef.current
      setPlaying(false); report(0); save(false)
      if (!np) return
      const r = afterEnded(np.n, np.total, timer)
      if (r.action === 'stop') { setTimer('off'); return }
      goChapter(np.nextN, true)
    }
    a.addEventListener('timeupdate', tu); a.addEventListener('play', pl); a.addEventListener('pause', pa); a.addEventListener('ended', ended); a.addEventListener('error', er)
    a.addEventListener('waiting', wait); a.addEventListener('playing', ready)
    return () => {
      a.removeEventListener('waiting', wait); a.removeEventListener('playing', ready)
      a.removeEventListener('error', er); a.removeEventListener('timeupdate', tu); a.removeEventListener('play', pl); a.removeEventListener('pause', pa); a.removeEventListener('ended', ended)
    }
  })

  const failed = nowPlaying !== null && failedUrl === nowPlaying.audio.url
  return (
    <Ctx.Provider value={{ audioRef, nowPlaying, playing, time, buffering, failed, nextError, rate, setRate, timer, setTimer, autoplayRef, start, seek, toggle, close, goChapter }}>
      <audio ref={audioRef} preload="metadata" />
      {children}
    </Ctx.Provider>
  )
}
