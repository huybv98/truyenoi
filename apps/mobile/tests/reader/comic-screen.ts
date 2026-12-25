import { AN, json, on, requests } from '../server'
import { atTop, rest, VIEW, WIDTH } from './phone'
import { act, screen } from '@testing-library/react-native'
import { DEFAULT_COMIC_SETTINGS } from '@truyenoi/api/reader-settings'
import type { Chapter, ComicSettings } from '@truyenoi/api/types'
import { Image } from 'expo-image'
import { Dimensions } from 'react-native'
import { kv } from '@/api/storage'
import { LIST, listOf } from '../comments/screen'
import { settle } from '../lists'
import { chapter, open, serve, type Own } from '../story/screen'
import { layPager } from './fingers'
import { at, PROGRESS, publish, saved, TOTAL } from './screen'

type ComicChapter = Extract<Chapter, { kind: 'comic' }>

/** Pages of a chapter, each 585 high on a screen of 390 x 800. */
export const PAGES = 10
export const HIGH = 585
export const comic = (n: number, own: Partial<ComicChapter> = {}): ComicChapter => ({
  kind: 'comic', story: { slug: 'mua-ha', title: 'Mưa hạ', type: 'comic', chapterCount: TOTAL }, n, title: `Tên ${n}`,
  prevN: n > 1 ? n - 1 : null, nextN: n < TOTAL ? n + 1 : null, commentCount: 0,
  pages: Array.from({ length: PAGES }, (_, i) => ({ url: `https://anh.test/${n}-${i + 1}.webp`, width: 800, height: 1200 })), ...own,
})

export const SETTINGS = 'PUT /api/v1/me/reader-settings'
/** The comic with its chapters 1 to TOTAL, and how this person reads comics. */
export function serveComic(own: Own = {}, settings: Partial<ComicSettings> = {}): void {
  serve({ type: 'comic', chapterCount: TOTAL, ...own }, { chapters: Array.from({ length: TOTAL }, (_, i) => chapter(i + 1)) })
  publish(...Array.from({ length: TOTAL }, (_, i) => comic(i + 1)))
  on(PROGRESS, saved)
  on(LIST, listOf([]))
  on('GET /api/v1/me', () => json({ ...AN, readerSettings: { updatedAt: '2026-12-01T00:00:00.000Z', comic: { ...DEFAULT_COMIC_SETTINGS, ...settings } } }))
  on(SETTINGS, ({ body }) => json(body))
}

/** The places that went to the server, as [chapter, what was said about it]. */
export const places = () => requests.filter(({ route }) => route === PROGRESS).map(({ body }) => {
  const { mode, n, ...place } = body as { mode: string; n: number; offset?: number; page?: number }
  if (mode !== 'read') throw new Error(`mode ${mode}`)
  return [n, place]
})

/** The pictures that were asked for ahead of their page. */
export const ahead = () => jest.mocked(Image.prefetch).mock.calls.flatMap(([urls]) => urls)
/** The pages whose picture is drawn or loading, seen or not. */
export const mounted = () => screen.queryAllByLabelText(/^Chương \d+, trang \d+$/, { includeHiddenElements: true }).map((page) => String(page.props.accessibilityLabel))

/** Opens the scroll mode and lets its list find its place. */
export async function scroll(n: number, query = '') {
  const app = await open(at(n, query))
  await rest(1000)
  return app
}
/** Opens the page mode. */
export async function pages(n: number, query = '') {
  const app = await open(at(n, query))
  await settle(100)
  await layPager()
  return app
}

/** The page at the top edge of the scroll mode, and how much of it is above. */
export const top = () => { const { words, frac } = atTop(); return [words, Math.abs(Math.round(frac * 100) / 100)] }

export const fails = (label: string) => act(async () => (screen.getByLabelText(label, { includeHiddenElements: true }).props.onError as (event: object) => void)({ nativeEvent: { error: 'x' } }))

beforeEach(() => {
  const phone = { width: WIDTH, height: VIEW, scale: 2.625, fontScale: 1 }
  Dimensions.set({ window: phone, screen: phone })
  jest.spyOn(Image, 'prefetch').mockResolvedValue(true)
  for (const key of ['truyen-reader-hint', 'truyen-reader-hint-page']) kv.set(key, '1')
})
