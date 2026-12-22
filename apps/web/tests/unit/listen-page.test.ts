import { expect, it, vi } from 'vitest'

vi.mock('@/server/session', () => ({ getViewer: async () => null }))
const { generateMetadata } = await import('@/app/(reader)/truyen/[slug]/nghe/[n]/page')

const meta = (n: string) => generateMetadata({ params: Promise.resolve({ slug: 'kiem-tam-van-dao', n }) })

// The page 404s for a chapter without narration; its tab title must not claim otherwise.
it('chương không có audio thì không đặt tiêu đề nghe', async () => {
  expect(await meta('1')).toEqual({})
})

it('chương có audio có tiêu đề nghe', async () => {
  expect((await meta('2')).title).toBe('Nghe Kiếm Tâm Vấn Đạo – Chương 2 · Truyện Ơi')
})
