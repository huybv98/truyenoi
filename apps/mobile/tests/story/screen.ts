import { json, on, pageOf, stored } from '../server'
import { fireEvent, screen } from '@testing-library/react-native'
import type { ChapterListItem, Review, StoryDetail } from '@truyenoi/api/types'
import { renderRouter, type RenderRouterResult } from 'expo-router/testing-library'
import { settle } from '../lists'
import sample from '../../../../contracts/story.json'

type Viewer = NonNullable<StoryDetail['viewer']>
export type Own = Partial<Omit<StoryDetail, 'viewer'>> & { viewer?: Partial<Viewer> }

const SLUG = 'mua-ha'
export const PAGE = `/truyen/${SLUG}`
export const STORY = `GET /api/v1/stories/${SLUG}`
export const CHAPTERS = `${STORY}/chapters`
export const REVIEWS = `${STORY}/reviews`
export const FAILED = 'Không thực hiện được. Thử lại sau.'

/** A story that the person has not opened before, unless `own` says otherwise. */
export const detail = ({ viewer, ...own }: Own = {}): StoryDetail => {
  const { type, status, ...rest } = sample
  return {
    ...rest, slug: SLUG, type: type === 'comic' ? 'comic' : 'text', status: status === 'completed' ? 'completed' : 'ongoing', hasAudio: false, firstAudioN: null, ...own,
    viewer: { following: false, readChapter: null, listenChapter: null, listenPositionSec: null, readOffset: null, readPage: null, review: null, canReview: false, isOwner: false, ...viewer },
  }
}

export const chapter = (n: number, own: Partial<ChapterListItem> = {}): ChapterListItem =>
  ({ n, title: `Tên ${n}`, publishedAt: '2026-12-01T00:00:00.000Z', locked: false, priceCoins: null, hasAudio: false, audioDurationSec: null, ...own })

/** Sorts and searches as the server does: digits are the beginning of a chapter number. */
export const chapterPages = (all: ChapterListItem[]) => ({ url }: { url: string }): Response => {
  const asked = new URL(url).searchParams
  const q = asked.get('q') ?? ''
  const found = all.filter((c) => (/^\d+$/.test(q) ? String(c.n).startsWith(q) : c.title.includes(q)))
  return pageOf(asked.get('sort') === 'desc' ? found.reverse() : found)({ url })
}

export const review = (n: number, own: Partial<Review> = {}): Review => ({
  id: `r${n}`, user: { id: `u${n}`, name: `Người ${n}`, avatarUrl: null }, stars: 4, body: `Nhận xét ${n}`,
  createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', ...own,
})

/** Puts the story and what belongs to it on the server. */
export function serve(own: Own = {}, { chapters = [chapter(1)], reviews = [] }: { chapters?: ChapterListItem[]; reviews?: Review[] } = {}): void {
  on(STORY, () => json(detail(own)))
  on(CHAPTERS, chapterPages(chapters))
  on(REVIEWS, pageOf(reviews))
  on(`${STORY}/related`, () => json([]))
}

export async function open(initialUrl = PAGE): Promise<RenderRouterResult> {
  await stored('minhan')
  const app = await renderRouter('./app', { initialUrl })
  // The story, and then what is asked for only with it.
  await settle(100)
  await settle(100)
  return app
}

export const button = (name: string | RegExp) => screen.getByRole('button', { name })
export const link = (name: string | RegExp) => screen.getByRole('link', { name })
export const press = async (name: string | RegExp) => { await fireEvent.press(button(name)); await settle() }
export const texts = (pattern: RegExp) => screen.queryAllByText(pattern).map((text) => text.children.join(''))
/** Signs in on the sign-in screen, as the next person at this phone. */
export async function signInAs({ email }: { email: string }): Promise<void> {
  await fireEvent.changeText(screen.getByLabelText('Email'), email)
  await fireEvent.changeText(screen.getByLabelText('Mật khẩu'), 'mat-khau')
  await press('Đăng nhập')
  await settle(100)
}
