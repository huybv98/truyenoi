import { ApiClientError } from '@truyenoi/api/client'
import { afterEnded, SKIP_SEC, type Rate, type Timer } from '@truyenoi/api/listen'
import type { ChapterAudioWithNav } from '@truyenoi/api/types'
import { createAudioPlaylist, type AudioPlaylist, type AudioPlaylistStatus } from 'expo-audio'
import { Platform } from 'react-native'
import { TIMEOUT } from '@/api/auth'
import { imageUrl } from '@/api/url'
import { nowPlaying, type NowPlaying } from './now-playing'
import { nearEnd, shouldQueueNext, timerExpired } from './queue'
import type { ListenProgress } from './use-listen-progress'

export interface ListenState {
  now: NowPlaying | null
  /** It sounds, or will as soon as it can. */
  playing: boolean
  timeSec: number
  /** It should sound, but the file is not here yet. */
  buffering: boolean
  /** This chapter cannot be played; or the one after it could not be loaded, and the sound stopped. */
  error: 'audio' | 'next' | null
  rate: Rate
  timer: Timer
}

/** Android sends this with an error; the types do not know it. */
type Status = AudioPlaylistStatus & { error?: unknown }

/** One list of the phone. It only grows at its end: iOS starts the playing chapter again for every other change. */
interface Run {
  list: AudioPlaylist
  stopListening: () => void
  /** The chapters in the list, at the same indexes. */
  tracks: NowPlaying[]
  index: number
  /** The phone has begun to load. Before that it says the same as after a stop. */
  begun: boolean
  /** The chapter can be moved about in. */
  loaded: boolean
  /** Where it begins, once it is loaded. */
  startAt: number
  /** Moves on their way: until they arrive the phone still tells the old time. */
  seeks: number
  /** It should sound. */
  wanted: boolean
  /** It did when the phone last said something. */
  sounding: boolean
  /** It ended, failed or was stopped for good, and nothing has sounded since. `play` alone does not start it again; the phone's own buttons do. */
  over: boolean
  onLockScreen: boolean
  /** The chapter after this one: on its way (neither), here, or not to be had. */
  next: { tries: number; chapter?: NowPlaying; failed?: 'again' | 'for good' } | null
  /** iOS: waits for the file since. */
  since: number | null
  patience?: ReturnType<typeof setTimeout>
}

const NOTHING: ListenState = { now: null, playing: false, timeSec: 0, buffering: false, error: null, rate: 1, timer: 'off' }
const LOCK_SCREEN = { showSeekBackward: true, seekBackwardIntervalSeconds: SKIP_SEC, showNextTrack: true }
/** The last event before the phone moves on is at most this many seconds before the end. */
const AT_END_SEC = 3
/** A timer that comes a moment early would find that it is not time yet. */
const LATE_MS = 100

const metadata = ({ n, chapterTitle, storyTitle, coverUrl }: NowPlaying) =>
  ({ title: `Chương ${n}: ${chapterTitle}`, artist: storyTitle, albumTitle: 'Truyện Ơi', artworkUrl: imageUrl(coverUrl) })
const source = ({ audio }: NowPlaying) => ({ uri: imageUrl(audio.url) })

/**
 * The one player of the app. The phone plays its list by itself, also while JavaScript gets no turn, and tells about it in
 * status events; everything here follows from those. `load` gets the audio of a chapter, `fresh` past every copy of it.
 */
export function createPlayer(load: (slug: string, n: number, fresh?: boolean) => Promise<ChapterAudioWithNav>, progress: ListenProgress) {
  let state = NOTHING
  let run: Run | null = null
  /** A chapter that starts as soon as it is here, and what was wrong before. */
  let jump: { error: ListenState['error'] } | null = null
  let endsAt: number | null = null
  let alarm: ReturnType<typeof setTimeout> | undefined

  const listeners = new Set<() => void>()
  const set = (change: Partial<ListenState>) => {
    const next = { ...state, ...change }
    if ((Object.keys(next) as (keyof ListenState)[]).every((key) => next[key] === state[key])) return
    state = next
    listeners.forEach((listener) => listener())
  }

  const leave = () => {
    const old = run
    run = jump = null
    if (!old) return
    clearTimeout(old.patience)
    old.stopListening()
    // `destroy` takes it off the lock screen, but by itself it would go on sounding.
    old.list.pause()
    old.list.destroy()
    old.list.release()
  }

  const open = (now: NowPlaying, sec: number, play: boolean) => {
    leave()
    const list = createAudioPlaylist({ sources: [source(now)] })
    list.playbackRate = state.rate
    const startAt = sec > 0 && sec < now.audio.durationSec ? sec : 0
    const own: Run = { list, stopListening: () => heard.remove(), tracks: [now], index: 0, begun: false, loaded: false, startAt, seeks: 0, wanted: false, sounding: false, over: false, onLockScreen: false, next: null, since: null }
    const heard = list.addListener('playlistStatusUpdate', (status) => { if (run === own) onStatus(own, status) })
    run = own
    set({ now, timeSec: startAt, playing: false, buffering: false, error: null })
    if (play) sound(own)
  }

  const sound = (own: Run) => {
    own.wanted = true
    // Once for each list: a second time Android makes a second media session with the same id, and can fail on that.
    if (!own.onLockScreen) own.list.setActiveForLockScreen(true, metadata(own.tracks[own.index]), LOCK_SCREEN)
    own.onLockScreen = true
    // It can also have stalled or failed since it was loaded.
    if (!own.loaded || !own.list.isLoaded || own.list.isBuffering) {
      set({ playing: true, buffering: true })
      waitFor(own)
      // It would begin at the top.
      if (own.startAt > 0) return
    }
    own.list.play()
  }

  const pause = () => {
    // What a retry was for is still wrong when it is taken back.
    const error = jump && !run?.wanted ? jump.error : state.error
    jump = null
    if (run) {
      run.wanted = run.sounding = false
      stopWaiting(run)
      run.list.pause()
    }
    set({ playing: false, buffering: false, error })
    progress.send()
  }

  /** iOS never says that a file cannot be played: it is not here after the time that a server gets. Android tells. */
  const waitFor = (own: Run) => {
    if (Platform.OS !== 'ios' || own.since !== null) return
    own.since = Date.now()
    own.patience = setTimeout(look, TIMEOUT + LATE_MS)
  }
  const stopWaiting = (own: Run) => { own.since = null; clearTimeout(own.patience) }

  const seek = async (own: Run, sec: number) => {
    own.seeks++
    await own.list.seekTo(sec).catch(() => {})
    own.seeks--
  }

  const onStatus = (own: Run, status: Status) => {
    const due = timerExpired(endsAt, Date.now())
    const sounds = status.playing && !status.isBuffering
    if (own.over) {
      // The buttons of the phone start it again, or this was only sent earlier. iOS can say so of an empty queue too. Android has
      // nothing loaded after an end or an error; what is loaded there was started again, though it may be paused by now.
      if (!sounds || !status.isLoaded || !(Platform.OS === 'android' ? own.list.isLoaded : own.list.playing)) return
      own.over = false
      set({ error: null })
    }
    if (status.currentIndex < own.index) {
      // iOS, when nothing is left in its queue, tells the last index that it reported. That is not always the last one.
      if (status.didJustFinish && own.loaded) return end(own, due)
      // Sent before the list moved on. Otherwise someone went back with a key of a headset, on Android perhaps to a file that is
      // not here yet, or fails.
      if ((Platform.OS === 'ios' && !status.isLoaded && !status.error) || own.list.currentIndex !== status.currentIndex) return
    }
    if (status.currentIndex !== own.index) {
      const { now, timeSec } = state
      if (now) progress.report(now.slug, now.n, now.audio.durationSec - timeSec <= AT_END_SEC ? 0 : timeSec)
      moveTo(own, status.currentIndex)
    }
    if (status.error) return giveUp(own, 'audio')
    if (status.isLoaded || status.isBuffering) own.begun = true

    // Also when nobody asked here: the lock screen did, or a call is over.
    if (sounds) own.wanted = own.sounding = true
    if (status.isLoaded) stopWaiting(own)
    if (status.isLoaded && !own.loaded) {
      own.loaded = true
      const { startAt } = own
      own.startAt = 0
      if (startAt > 0) {
        void seek(own, startAt).then(() => { if (run === own && own.wanted) sound(own) })
        return
      }
    }
    const { now } = state
    if (now && status.isLoaded && own.seeks === 0 && !status.didJustFinish) {
      set({ timeSec: status.currentTime })
      if (sounds) progress.report(now.slug, now.n, status.currentTime)
    }

    if (status.didJustFinish) return end(own, due)
    if (due) return stopByTimer()

    // Android: the stop key of a headset.
    if (Platform.OS === 'android' && own.begun && !status.isLoaded && !status.isBuffering) return giveUp(own, null)
    // The phone stopped it: a call, headphones that were pulled out, the button on the lock screen.
    if (!sounds && own.sounding && status.isLoaded && !status.isBuffering) {
      own.wanted = own.sounding = false
      progress.send()
    }
    const waits = own.wanted && (status.isBuffering || !status.isLoaded)
    set({ playing: sounds || waits, buffering: waits })
    // A file that only comes too slowly stays loaded.
    if (waits && !status.isLoaded) waitFor(own)
    if (sounds) queueNext(own)
  }

  /** The list is at another chapter now. The server hears of the old one first, so that it ends up with this one. */
  const moveTo = (own: Run, index: number) => {
    const now = own.tracks[index]
    Object.assign(own, { index, begun: false, loaded: false, startAt: 0, next: null })
    stopWaiting(own)
    set({ now, timeSec: 0, error: null })
    own.list.updateLockScreenMetadata(metadata(now))
    progress.report(now.slug, now.n, 0)
    progress.send()
    if (state.timer === 'chapter') cutAfter(own)
  }

  /** No chapter follows this one any more. Not when the phone is there already: then it stops at the end of that one. */
  const cutAfter = (own: Run) => {
    while (own.tracks.length - 1 > own.index && own.list.currentIndex === own.index) {
      own.tracks.pop()
      own.list.remove(own.tracks.length)
    }
  }

  const queueNext = (own: Run) => {
    const { now, timeSec, timer } = state
    if (!now) return
    const { nextN, audio: { durationSec } } = now
    if (!shouldQueueNext({ timeSec, durationSec, nextN, queued: own.tracks.length - 1 > own.index, timer })) return
    if (own.next?.chapter) append(own, own.next.chapter)
    else if (!own.next || (own.next.failed === 'again' && nearEnd(timeSec, durationSec))) ask(own)
  }

  const append = (own: Run, chapter: NowPlaying) => {
    own.tracks.push(chapter)
    own.list.add(source(chapter))
  }

  const ask = (own: Run) => {
    const { now } = state
    if (!now || now.nextN === null) return
    const next: NonNullable<Run['next']> = { tries: (own.next?.tries ?? 0) + 1 }
    own.next = next
    const current = () => run === own && own.next === next
    load(now.slug, now.nextN).then((audio) => {
      if (!current()) return
      next.chapter = nowPlaying(now, audio)
      if (!own.over) queueNext(own)
      else if (own.wanted) { append(own, next.chapter); goOn(own) }
      else open(next.chapter, 0, false)
    }, (error: unknown) => {
      if (!current()) return
      next.failed = next.tries > 1 || (error instanceof ApiClientError && error.status === 429) ? 'for good' : 'again'
      if (own.over) askAgain(own)
    })
  }

  /** The chapter is over, and the next one is not here. */
  const askAgain = (own: Run) => {
    if (own.next?.failed === 'for good') {
      own.next = null
      own.wanted = false
      set({ playing: false, buffering: false, error: 'next' })
    } else if (!own.next || own.next.failed) ask(own)
  }

  const end = (own: Run, due: boolean) => {
    const { now, timer } = state
    if (!now) return
    own.over = true
    own.sounding = false
    // So that it begins at the top when it is opened again.
    progress.report(now.slug, now.n, 0)
    progress.send()
    if (due || now.nextN === null || afterEnded(now.n, now.total, timer).action === 'stop') {
      own.wanted = false
      own.next = null
      setTimer('off')
      set({ playing: false, buffering: false, timeSec: 0 })
    } else if (own.tracks.length - 1 > own.index) goOn(own)
    else {
      own.wanted = true
      set({ playing: true, buffering: true, timeSec: 0 })
      askAgain(own)
    }
  }

  /** The next chapter came after the end of this one. In the same list: Android lets no app in the background start a new one. */
  const goOn = (own: Run) => {
    own.over = false
    own.wanted = true
    moveTo(own, own.tracks.length - 1)
    // An empty queue of iOS is there already.
    if (own.list.currentIndex !== own.index) own.list.next()
    own.list.play()
  }

  /** This list does not go on by itself. */
  const giveUp = (own: Run, error: 'audio' | null) => {
    own.over = true
    own.next = null
    own.wanted = own.sounding = false
    stopWaiting(own)
    // It may still come, on iOS.
    own.list.pause()
    set({ playing: false, buffering: false, error })
    progress.send()
  }

  const stopByTimer = () => {
    // Also when it seems to be silent: the lock screen can have asked for a file that is still on its way.
    if (run || state.playing) pause()
    setTimer('off')
  }

  /** Compares the clock with what should have happened by now. Events of the phone do so too; none come while it is paused. */
  const look = () => {
    if (timerExpired(endsAt, Date.now())) stopByTimer()
    const own = run
    if (!own || own.since === null) return
    // It knows how long the file is: slow, but on its way. A file that was here before and no longer is has failed.
    const left = own.since + (!own.loaded && own.list.duration > 0 ? 4 : 1) * TIMEOUT - Date.now()
    clearTimeout(own.patience)
    if (own.list.isLoaded) stopWaiting(own)
    else if (left > 0) own.patience = setTimeout(look, left + LATE_MS)
    else giveUp(own, 'audio')
  }

  const setTimer = (timer: Timer) => {
    clearTimeout(alarm)
    endsAt = null
    if (typeof timer === 'number') {
      endsAt = Date.now() + timer * 60_000
      // Only for what is seen while the app is open; in the background it may not come.
      alarm = setTimeout(look, timer * 60_000 + LATE_MS)
    }
    set({ timer })
    if (timer === 'chapter' && run) cutAfter(run)
  }

  const jumpTo = (n: number, sec: number, error: 'audio' | 'next') => {
    const { now } = state
    if (!now) return
    const own = (jump = { error: state.error })
    // What still sounds goes on until then.
    const silent = !run?.sounding
    set({ error: null, ...(silent && { playing: true, buffering: true }) })
    load(now.slug, n, true).then((audio) => {
      if (jump !== own) return
      progress.send()
      open(nowPlaying(now, audio), sec, true)
    }, () => {
      if (jump !== own) return
      jump = null
      if (!run?.wanted) set({ error, playing: false, buffering: false })
      // The phone plays the old chapter by now: only the next one is missing.
      else if (error === 'next') set({ error })
    })
  }

  const actions = {
    /** Loads a chapter, without a sound. The one that plays already goes on as it is. */
    start(now: NowPlaying, startSec: number) {
      if (run && state.now?.slug === now.slug && state.now.n === now.n) {
        run.tracks[run.index] = now
        return set({ now })
      }
      progress.send()
      open(now, startSec, false)
    },
    toggle() {
      if (state.playing) return pause()
      if (!run || !state.now) return
      look()
      // Not when they went back in the chapter that ended before the next one was there.
      if (state.error === 'audio' || (state.error && state.timeSec === 0)) return actions.retry()
      if (!run.over) return sound(run)
      if (!run.next) return open(state.now, state.timeSec, true)
      // It was stopped while it waited for the next chapter.
      run.wanted = true
      set({ playing: true, buffering: true })
    },
    seekTo(sec: number) {
      const { now } = state
      if (!run || !now) return
      const to = Math.min(Math.max(0, sec), now.audio.durationSec)
      set({ timeSec: to })
      progress.report(now.slug, now.n, to)
      // After the end the next play begins there.
      if (run.over) return
      if (run.loaded) void seek(run, to)
      else run.startAt = to
    },
    seekBy: (sec: number) => actions.seekTo(state.timeSec + sec),
    retry() {
      const { now, timeSec, error } = state
      if (error === 'audio' && now) jumpTo(now.n, timeSec, 'audio')
      if (error === 'next' && now?.nextN) jumpTo(now.nextN, 0, 'next')
    },
    setRate(rate: Rate) {
      set({ rate })
      if (run) run.list.playbackRate = rate
    },
    setTimer,
    close() {
      progress.send()
      leave()
      setTimer('off')
      set({ ...NOTHING, rate: state.rate })
    },
  }
  return {
    actions, look,
    get: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => void listeners.delete(listener) },
  }
}
export type Player = ReturnType<typeof createPlayer>
