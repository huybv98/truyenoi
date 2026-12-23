// @vitest-environment node
import type { ReactElement } from 'react'
import ReviewsPage from '@/app/(site)/truyen/[slug]/danh-gia/page'
import CommentsPage from '@/app/(site)/truyen/[slug]/binh-luan/page'
import ChapterPage from '@/app/(reader)/truyen/[slug]/chuong/[n]/page'
import StoryPage from '@/app/(site)/truyen/[slug]/page'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'

// The web has no block button, only the result: every page that lists comments or reviews must pass its viewer on.
let viewerId: string | null = null
vi.mock('@/server/session', () => ({
  getViewer: async () => viewerId && ({ id: viewerId, name: 'x', email: 'x@x', avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null }),
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))

const params = Promise.resolve({ slug: 'kiem-tam-van-dao' })
const searchParams = Promise.resolve({})
// The pages are plain async functions: their element's props are what the client gets.
const props = async (page: Promise<ReactElement<unknown>>) => (await page).props as Record<string, never>

async function seen() {
  const reviews = await props(ReviewsPage({ params }))
  const story = await props(StoryPage({ params }))
  const comments = await props(CommentsPage({ params, searchParams }))
  const chapterComments = await props(CommentsPage({ params, searchParams: Promise.resolve({ chapter: '298' }) }))
  const reader = await props(ChapterPage({ params: Promise.resolve({ slug: 'kiem-tam-van-dao', n: '298' }), searchParams }))
  return {
    text: JSON.stringify([reviews, story, comments]),
    counts: [reviews.total, story.reviewTotal, comments.total, chapterComments.total, (reader.children[1] as ReactElement<{ first: { commentCount: number } }>).props.first.commentCount],
  }
}

beforeEach(() => { resetMockState(); viewerId = null })

it('trang đánh giá, truyện, bình luận và trình đọc: người bị chặn không còn, số đếm khớp', async () => {
  const [reviewer] = (await getRepo().listReviewPage('kiem-tam-id', { page: 1, pageSize: 1, viewerId: null })).rows
  const guest = await seen()
  expect(guest.text).toContain(`"${reviewer.user.id}"`)
  expect(guest.text).toContain('"u-hoang-long"')
  for (const id of new Set([reviewer.user.id, 'u-hoang-long'])) await getRepo().setBlocked('u-khac', id, true, new Date().toISOString())
  viewerId = 'u-khac'
  const blocker = await seen()
  expect(blocker.text).not.toContain(`"${reviewer.user.id}"`)
  expect(blocker.text).not.toContain('"u-hoang-long"')
  const hidden = (await getRepo().listReviewPage('kiem-tam-id', { page: 1, pageSize: 50, viewerId: null })).rows.filter((r) => [reviewer.user.id, 'u-hoang-long'].includes(r.user.id)).length
  const [reviews, storyReviews, comments, chapterComments, reader] = guest.counts
  const hiddenComments = (await getRepo().countComments('kiem-tam-id', { viewerId: null })) - (await getRepo().countComments('kiem-tam-id', { viewerId: 'u-khac' }))
  expect(hiddenComments).toBeGreaterThan(0)
  expect(blocker.counts).toEqual([reviews - hidden, storyReviews - hidden, comments - hiddenComments, chapterComments - 1, reader - 1])
  viewerId = null
  expect((await seen()).counts).toEqual(guest.counts)
})
