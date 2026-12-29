'use client'

import { useEffect, useRef } from 'react'
import { SKIP_SEC } from '@truyenoi/api/listen'
import { useListenSession, type Session } from './ListenSession'

const ACTIONS: MediaSessionAction[] = ['play', 'pause', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack', 'stop']

// Lock screen, headset and OS media controls for the app-wide player (spec 2026-12-20-trinh-phat-nho 5.5).
export function useMediaSession(s: Session): void {
  // Handlers read the latest session, so they are registered once per chapter rather than on every time update.
  const live = useRef(s)
  useEffect(() => { live.current = s })
  const np = s.nowPlaying

  useEffect(() => {
    const ms = mediaSession()
    if (!ms) return
    if (!np) {
      ms.metadata = null
      for (const a of ACTIONS) setHandler(ms, a, null)
      return
    }
    ms.metadata = new MediaMetadata({ title: `Chương ${np.n}: ${np.chapterTitle}`, artist: np.storyTitle, album: 'Truyện Ơi', artwork: [{ src: np.coverUrl }] })
    const on: Partial<Record<MediaSessionAction, MediaSessionActionHandler>> = {
      play: () => { if (!live.current.playing) live.current.toggle() },
      pause: () => { if (live.current.playing) live.current.toggle() },
      seekbackward: (d) => live.current.seek(live.current.time - (d.seekOffset ?? SKIP_SEC)),
      seekforward: (d) => live.current.seek(live.current.time + (d.seekOffset ?? SKIP_SEC)),
      seekto: (d) => { if (d.seekTime !== undefined) live.current.seek(d.seekTime) },
      // The OS shows a button for every action that has a handler.
      previoustrack: np.prevN === null ? undefined : () => live.current.goChapter(np.prevN, true),
      nexttrack: np.nextN === null ? undefined : () => live.current.goChapter(np.nextN, true),
      stop: () => live.current.close(),
    }
    for (const a of ACTIONS) setHandler(ms, a, on[a] ?? null)
  }, [np])

  const playing = s.playing
  useEffect(() => {
    const ms = mediaSession()
    if (ms) ms.playbackState = np ? (playing ? 'playing' : 'paused') : 'none'
  }, [np, playing])

  const duration = np?.audio.durationSec
  const rate = s.rate
  useEffect(() => {
    const ms = mediaSession()
    if (!ms || duration === undefined || !ms.setPositionState) return
    const sync = (position: number) => {
      // Throws when position > duration or the rate is 0; a wrong lock-screen bar must never break playback.
      try { ms.setPositionState({ duration, position: Math.min(position, duration), playbackRate: rate }) } catch {}
    }
    sync(live.current.time)
    // After a seek, from any control, the OS bar jumps too; between seeks it advances by itself from the rate.
    const a = live.current.audioRef.current
    const seeked = () => sync(a?.currentTime ?? 0)
    a?.addEventListener('seeked', seeked)
    return () => a?.removeEventListener('seeked', seeked)
  }, [duration, rate, np, playing])
}

const mediaSession = (): MediaSession | undefined => (typeof navigator === 'undefined' ? undefined : navigator.mediaSession)

// Browsers throw on actions they do not support (older Safari has no "stop" or "seekto").
function setHandler(ms: MediaSession, a: MediaSessionAction, h: MediaSessionActionHandler | null) {
  try { ms.setActionHandler(a, h) } catch {}
}

// Mounted inside the app-wide provider, next to the mini player.
export function MediaSessionControls(): null {
  useMediaSession(useListenSession())
  return null
}
