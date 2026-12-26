import type { AudioLockScreenOptions, AudioMetadata, AudioPlaylistStatus } from 'expo-audio'
import { Platform } from 'react-native'

// What a phone does with an `AudioPlaylist` of expo-audio 58.0.12, read from its source and not from its types. It plays, ends
// and moves on by itself, tells JavaScript in the order of the native code, and does so later: an event waits until
// JavaScript runs. Names in brackets are functions of android/.../{AudioPlaylist,BaseAudioPlayer,AudioModule}.kt and of
// ios/{AudioPlaylist,AudioModule}.swift.

type Status = AudioPlaylistStatus & { error?: { message: string; code: number } }
type Listener = (event: never) => void
/** Between two events while it plays (`updateInterval`). */
export const STEP = 500

export const phone = {
  lists: [] as FakePlaylist[],
  /** Seconds of every file. */
  length: 100,
  /** Files that cannot be played, and files that do not get here. */
  broken: new Set<string>(),
  slow: new Set<string>(),
  /** Another app or a call holds the sound: Android then refuses `play` without a word [playWithAudioFocus]. */
  busy: false,
  /** iOS: a seek arrives only then; meanwhile it tells the old time. */
  far: null as Promise<void> | null,
  /** Calls to a list that was given back. */
  misused: 0,
  /**
   * Android: a new list speaks before it has begun to load. In the source it has begun by the time JavaScript can hear it
   * [AudioModule, Constructor], but it takes no more than another order there.
   */
  idleFirst: false,
  /** iOS: the finished file can leave the queue before or after the message about the end. */
  emptyFirst: false,
  mode: null as object | null,
  waiting: [] as (() => void)[],
  asleep: false,
}
export function resetPhone(): void {
  Object.assign(phone, { lists: [], length: 100, broken: new Set(), slow: new Set(), busy: false, far: null, misused: 0, idleFirst: false, emptyFirst: false, mode: null, waiting: [], asleep: false })
}
export function deliver(): void {
  while (!phone.asleep && phone.waiting.length > 0) phone.waiting.shift()!()
}

export class FakePlaylist {
  readonly id = String(Math.random())
  readonly android = Platform.OS === 'android'
  sources: string[]
  index = 0
  time = 0
  /**
   * `stalled`: it played, and the rest of the file does not come fast enough. `failed`: Android then needs `prepare()`, which
   * only the constructor calls [loadInitialPlaylist]; iOS keeps an item that has failed.
   */
  state: 'loading' | 'ready' | 'stalled' | 'ended' | 'failed' = 'loading'
  /** How long the file of this chapter is was read from it. */
  known = false
  /** The last index that was reported (`previousMediaItemIndex`, `previousTrackIndex`). */
  memory = 0
  /** It should sound as soon as it can (`playWhenReady`; a rate above 0 on iOS). */
  wants = false
  /** Android says this in place of `playing` while it buffers. */
  intended = false
  rate = 1
  released = false
  /** What the lock screen shows, and which buttons. */
  lock: { metadata?: AudioMetadata; options?: AudioLockScreenOptions } | null = null
  listeners = new Map<string, Set<Listener>>()

  constructor(sources: { uri: string }[], readonly updateInterval: number) {
    this.sources = sources.map(({ uri }) => uri)
    phone.lists.push(this)
    if (this.android && phone.idleFirst) this.send({ isBuffering: false })
    if (this.android) this.send()
  }

  get sounding(): boolean { return this.wants && this.state === 'ready' && !this.released }
  get currentIndex(): number { this.alive(); return this.status().currentIndex }
  get currentTime(): number { this.alive(); return this.status().currentTime }
  get duration(): number { this.alive(); return this.status().duration }
  get playing(): boolean { this.alive(); return this.sounding }
  /** Android: not at the end, unlike in a status. */
  get isLoaded(): boolean { this.alive(); return this.status().isLoaded && !(this.android && this.state === 'ended') }
  get isBuffering(): boolean { this.alive(); return this.status().isBuffering }
  get playbackRate(): number { this.alive(); return this.rate }
  set playbackRate(rate: number) { this.alive(); this.rate = Math.min(rate, 2) }

  addListener(name: string, listener: Listener) {
    const all = this.listeners.get(name) ?? new Set()
    this.listeners.set(name, all.add(listener))
    return { remove: () => void all.delete(listener) }
  }

  play(): void {
    this.alive()
    if (this.android && phone.busy) return
    const before = this.sounding
    this.wants = true
    if (this.sounding && !before) { this.intended = true; this.send() }
  }

  pause(): void {
    this.alive()
    const before = this.sounding
    this.wants = false
    // Not while it buffers: then Android goes on to say `playing` [onIsPlayingChanged].
    if (before) { this.intended = false; this.send() }
  }

  async seekTo(seconds: number): Promise<void> {
    this.alive()
    // An item that is not ready does not take it.
    if (!this.android && this.state !== 'ready') return
    if (!this.android) await phone.far
    if (this.released) return
    // One that was on its way already.
    this.send()
    this.time = seconds
    // Android goes on by itself from there: nobody paused it at the end.
    if (this.state === 'ended') this.state = 'loading'
    this.send({ currentTime: seconds })
  }

  add({ uri }: { uri: string }): void {
    this.alive()
    this.sources.push(uri)
    // iOS: the queue was empty, so the new item is the current one at once. `trackChanged` never says so.
    if (!this.android && this.state === 'ended') { this.index = this.sources.length - 1; this.fetch() }
    this.send()
  }

  remove(index: number): void {
    this.alive()
    this.sources.splice(index, 1)
    if (index < this.index) this.index--
    // iOS builds the queue again, and what was playing starts from 0. Android goes on, but keeps the old index in `memory`.
    if (!this.android && index <= this.index) { this.memory = this.index; this.fetch() }
    this.send()
  }

  next(): void {
    this.alive()
    if (this.index >= this.sources.length - 1) return
    this.index++
    const { state } = this
    this.fetch()
    if (state === 'failed') this.state = state
    // A seek, for Android [onPositionDiscontinuity].
    if (this.android) this.send({ currentTime: 0 })
    this.itemChanged()
  }

  setActiveForLockScreen(active: boolean, metadata?: AudioMetadata, options?: AudioLockScreenOptions): void {
    this.alive()
    // It makes a second session with the id of the first, which its service may still have [assignBasicMediaSession].
    if (active && this.lock) throw new Error('Session ID should be unique')
    this.lock = active ? { metadata, options } : null
  }
  updateLockScreenMetadata(metadata: AudioMetadata): void { this.alive(); if (this.lock) this.lock.metadata = metadata }
  clearLockScreenControls(): void { this.alive(); this.lock = null }
  /** Takes it off the lock screen and out of the module's list. It goes on playing. */
  destroy(): void { this.alive(); this.lock = null }
  release(): void { this.released = true; this.lock = null }

  // What the lock screen, a headset or a car asks of the phone itself. JavaScript hears of it only by what follows. Android: the
  // session of media3 1.9.1, which AudioControlsService makes; iOS: ios/MediaController.swift.

  /** Play. Android first goes back to the start after the end, and gets ready again after an error [Util.handlePlayButtonAction]. */
  pressPlay(): void {
    if (this.android && this.state === 'ended') { this.time = 0; this.state = 'loading'; this.send({ currentTime: 0 }) }
    if (this.android && this.state === 'failed') { this.state = 'loading'; this.send() }
    this.play()
  }
  /** Back 15 seconds [seekBackward]. */
  pressBack(): void { void this.seekTo(Math.max(0, this.time - 15)) }
  /** Android: the key for the chapter before works although no such button is shown [onConnect, BasePlayer.seekToPrevious]. */
  pressPrevious(): void {
    if (this.index === 0 || this.time > 3) return void this.seekTo(0)
    this.index--
    this.fetch()
    this.send({ currentTime: 0 })
    this.itemChanged()
  }
  /** Android: the stop key. As after an error, but nothing is said about one [MediaSessionStub.stopForControllerInfo]. */
  pressStop(): void { this.state = 'failed'; this.intended = false; this.send(); this.send() }

  /** `ms` go by. */
  tick(ms: number): void {
    if (this.released) return
    if (this.state === 'loading' || this.state === 'stalled') this.load()
    if (!this.sounding) return
    this.time += (ms / 1000) * this.rate
    if (this.time < phone.length) { if (ms > 0) this.send(); return }
    if (this.index >= this.sources.length - 1) return this.end()
    const time = this.time - phone.length
    this.index++
    this.fetch()
    this.time = time
    // The next file was loaded meanwhile, unless something is wrong with it. Android has stopped over that by now: it says
    // that it moved on, idle, and gives the error right after it, in the same update [ExoPlayerImpl.updatePlaybackInfo].
    const failed = this.android && this.at(phone.broken)
    if (failed) this.state = 'failed'
    else if (!this.at(phone.slow) && !this.at(phone.broken)) this.arrive()
    this.itemChanged()
    if (failed) this.fail()
  }

  stall(): void { this.state = 'stalled'; this.send() }
  /** Android says it once, and then what became of it. iOS only says that it stopped, if it played: its observer of the time does. */
  fail(): void {
    const before = this.sounding
    this.state = 'failed'
    if (this.android) this.send({ error: { message: 'Source error', code: 2004 } })
    if (this.android || before) this.send()
  }

  status(): Status {
    // iOS: nothing is in the queue any more [currentTrackIndex, currentTime, isBuffering].
    const empty = !this.android && this.state === 'ended'
    const buffering = this.state === 'loading' || this.state === 'stalled'
    return {
      id: this.id, trackCount: this.sources.length, muted: false, volume: 1, loop: 'none', didJustFinish: false, playbackRate: this.rate,
      currentIndex: empty ? this.memory : this.index,
      currentTime: empty ? 0 : this.time,
      duration: empty || !this.known ? 0 : phone.length,
      playing: this.android && buffering ? this.intended : this.sounding,
      isBuffering: buffering || empty || (!this.android && this.state === 'failed'),
      // iOS asks the item, not the player: a stall changes nothing about it.
      isLoaded: this.state === 'ready' || this.state === (this.android ? 'ended' : 'stalled'),
    }
  }

  private fetch(): void { this.time = 0; this.known = false; this.state = 'loading' }
  private arrive(): void { this.known = true; this.state = 'ready' }
  private at(files: Set<string>): boolean { return files.has(this.sources[this.index]) }
  private load(): void {
    if (this.at(phone.slow)) return
    if (this.at(phone.broken)) return this.fail()
    this.arrive()
    this.intended = this.wants
    this.send()
    if (this.wants) this.send()
  }
  private end(): void {
    this.time = phone.length
    const say = () => this.send({ playing: false, didJustFinish: true })
    this.intended = false
    if (this.android) { this.state = 'ended'; return say() }
    if (!phone.emptyFirst) say()
    this.state = 'ended'
    this.wants = false
    this.send()
    if (phone.emptyFirst) say()
  }
  private itemChanged(): void {
    if (this.index !== this.memory) {
      this.emit('trackChanged', { previousIndex: this.memory, currentIndex: this.index })
      this.send()
      this.memory = this.index
      if (!this.android) return
    }
    this.send()
  }
  private send(more: Partial<Status> = {}): void { this.emit('playlistStatusUpdate', { ...this.status(), ...more }) }
  private emit(name: string, event: object): void {
    phone.waiting.push(() => { if (!this.released) this.listeners.get(name)?.forEach((listener) => listener(event as never)) })
    queueMicrotask(deliver)
  }
  private alive(): void {
    if (!this.released) return
    phone.misused++
    throw new Error('Cannot use a released shared object')
  }
}

/** In the place of the module (tests/setup.js). */
export const expoAudio = {
  createAudioPlaylist: ({ sources = [], updateInterval = STEP }: { sources?: { uri: string }[]; updateInterval?: number }) => new FakePlaylist(sources, updateInterval),
  setAudioModeAsync: async (mode: object) => { phone.mode = mode },
}
