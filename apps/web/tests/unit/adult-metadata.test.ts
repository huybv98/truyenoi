import { expect, it, vi } from 'vitest'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'

// A guest (showAdult off) gets the 18+ gate from the layout; the tab title and description must not leak what the gate hides.
vi.mock('@/server/session', () => ({ getViewer: async () => null }))
beforeEach(resetMockState)

const ADULT = 'dem-trang-sai-gon'
// Imported up front: the first dynamic import of a page module can take longer than one test's timeout.
const loaded = {
  story: await import('@/app/(site)/truyen/[slug]/page'),
  comments: await import('@/app/(site)/truyen/[slug]/binh-luan/page'),
  reviews: await import('@/app/(site)/truyen/[slug]/danh-gia/page'),
  chapter: await import('@/app/(reader)/truyen/[slug]/chuong/[n]/page'),
  listen: await import('@/app/(reader)/truyen/[slug]/nghe/[n]/page'),
}
const pages = Object.fromEntries(Object.entries(loaded).map(([k, m]) => [k, async () => m])) as { [K in keyof typeof loaded]: () => Promise<(typeof loaded)[K]> }

it.each(Object.keys(pages) as (keyof typeof pages)[])('trang %s của truyện 18+ không có metadata khi cổng 18+ đang đóng', async (k) => {
  const { generateMetadata } = await pages[k]()
  expect(await generateMetadata({ params: Promise.resolve({ slug: ADULT, n: '1' }) })).toEqual({})
})

it('metadata chương bị chặn 18+ không tính lượt đọc', async () => {
  const views = async () => (await getRepo().findStoryBySlug(ADULT))!.views
  const before = await views()
  const { generateMetadata } = await pages.chapter()
  await generateMetadata({ params: Promise.resolve({ slug: ADULT, n: '1' }) })
  expect(await views()).toBe(before)
})

it('truyện thường vẫn có tiêu đề', async () => {
  const { generateMetadata } = await pages.story()
  expect((await generateMetadata({ params: Promise.resolve({ slug: 'kiem-tam-van-dao' }) })).title).toBe('Kiếm Tâm Vấn Đạo · Truyện Ơi')
})
