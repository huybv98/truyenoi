'use client'

import { createContext, useContext, useEffect, useRef, useState, type MutableRefObject, type ReactNode, type RefObject } from 'react'
import type { Rate, Timer } from './useSleepTimer'

interface Session {
  audioRef: RefObject<HTMLAudioElement | null>
  rate: Rate; setRate(r: Rate): void
  timer: Timer; setTimer(t: Timer): void
  // Chapter number to autoplay, set by chapter buttons / auto-next and consumed by that chapter's AudioPlayer mount
  // (the page remounts per chapter). Keyed by n so an intent for a chapter that 404s cannot leak into another one.
  autoplayRef: MutableRefObject<number | null>
}

const Ctx = createContext<Session | null>(null)
export const useListenSession = (): Session => {
  const s = useContext(Ctx)
  if (!s) throw new Error('useListenSession needs ListenSessionProvider')
  return s
}

export function ListenSessionProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const autoplayRef = useRef<number | null>(null)
  const [rate, setRate] = useState<Rate>(1)
  const [timer, setTimer] = useState<Timer>('off')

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
  // Leaving the listen screens must stop playback.
  useEffect(() => {
    const a = audioRef.current
    return () => { a?.pause() }
  }, [])

  return (
    <Ctx.Provider value={{ audioRef, rate, setRate, timer, setTimer, autoplayRef }}>
      <audio ref={audioRef} preload="metadata" />
      {children}
    </Ctx.Provider>
  )
}
