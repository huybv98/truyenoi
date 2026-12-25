import { json, on, requests } from '../server'
import { act, screen } from '@testing-library/react-native'
import type { ChapterAudioWithNav } from '@truyenoi/api/types'
import { router } from 'expo-router'
import { Platform } from 'react-native'
import { settle } from '../lists'
import { PROGRESS, saved } from '../reader/screen'
import { button, chapter, open, PAGE, press, serve, STORY, type Own } from '../story/screen'
import { deliver, phone, resetPhone, STEP } from './native-audio'

/** Chapters 1 to LAST have audio, each of 100 seconds. */
export const LAST = 4
export const at = (n: number) => `${PAGE}/nghe/${n}`
export const AUDIO = (n: number) => `${STORY}/chapters/${n}/audio`
export const file = (n: number) => `https://tep.test/mua-ha/${n}.mp3`

export const audio = (n: number, own: Partial<ChapterAudioWithNav> = {}): ChapterAudioWithNav => ({
  n, url: file(n), durationSec: phone.length, sizeBytes: 1000, narrator: 'Lam An', title: `Tên ${n}`, prevN: n > 1 ? n - 1 : null, nextN: n < LAST ? n + 1 : null, ...own,
})
export function serveAudio(own: Own = {}): void {
  const all = Array.from({ length: LAST }, (_, i) => i + 1)
  serve({ title: 'Mưa hạ', hasAudio: true, firstAudioN: 1, chapterCount: LAST, ...own }, { chapters: all.map((n) => chapter(n, { hasAudio: true, audioDurationSec: phone.length })) })
  for (const n of all) on(AUDIO(n), () => json(audio(n)))
  on(PROGRESS, saved)
}

/** Lets the phone play and JavaScript run for `ms`. */
export async function run(ms = 0): Promise<void> {
  for (let left = ms; left >= 0; left -= STEP) {
    await act(async () => phone.lists.forEach((list) => list.tick(Math.min(left, STEP))))
    await settle(Math.min(left, STEP))
  }
}
/** The phone plays on for `ms` while JavaScript gets no turn, as it can happen in the background. Then it gets every event. */
export async function doze(ms: number): Promise<void> {
  phone.asleep = true
  for (let left = ms; left > 0; left -= STEP) {
    phone.lists.forEach((list) => list.tick(Math.min(left, STEP)))
    jest.setSystemTime(Date.now() + Math.min(left, STEP))
  }
  phone.asleep = false
  await act(async () => deliver())
  await settle()
}

export async function listen(url: string) {
  const app = await open(url)
  await run()
  return app
}

export const go = async (url: string) => { await act(async () => router.push(url as '/toi')); await settle(100); await run() }
export const back = async () => { await act(async () => router.back()); await run() }
export const shown = (n: number) => expect(screen.getByText(`Chương ${n}: Tên ${n}`)).toBeOnTheScreen()
/** Listens to chapter `n` from the start. */
export async function play(n: number, own?: Own) {
  serveAudio(own)
  const app = await listen(at(n))
  await press('Phát')
  await run()
  return app
}

/** Presses "Hẹn giờ" until it says `label`. */
export const timer = async (label: string) => { for (let i = 0; i < 5 && !screen.queryByRole('button', { name: `Hẹn giờ: ${label}` }); i++) await press(/^Hẹn giờ/); button(`Hẹn giờ: ${label}`) }

/** The lists that exist on the phone. */
export const live = () => phone.lists.filter((list) => !list.released)
/** What can be heard, as [address, second]. */
export const heard = () => phone.lists.filter((list) => list.sounding).map((list) => [list.sources[list.index], Math.round(list.time)])
/** The one list that there is. */
export function list() {
  const all = live()
  if (all.length !== 1) throw new Error(`${all.length} lists`)
  return all[0]
}

/** The chapters whose audio was asked for, in order. */
export const asked = () => requests.flatMap(({ route }) => Number(/\/chapters\/(\d+)\/audio$/.exec(route)?.[1] ?? NaN) || [])
/** The places in the audio that went to the server, as [chapter, second]. */
export const places = () => requests.filter(({ route, body }) => route === PROGRESS && (body as { mode?: string }).mode === 'listen')
  .map(({ body }) => { const { n, positionSec } = body as { n: number; positionSec: number }; return [n, positionSec] })

export const player = () => screen.queryByLabelText('Trình phát nhỏ')

let replaced: { restore(): void } | null = null
/** The phone of this test. */
export const platform = (os: 'ios' | 'android') => { replaced = jest.replaceProperty(Platform, 'OS', os) }
beforeEach(resetPhone)
afterEach(() => { replaced?.restore(); replaced = null; expect(phone.misused).toBe(0) })
