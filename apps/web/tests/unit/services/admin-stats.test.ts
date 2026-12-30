import type { Me, Role } from '@truyenoi/api/types'
import { vnDay } from '@/lib/vn-day'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { getAdminStats } from '@/server/services/admin-stats'
import { createChapter, createStory, publishChapter } from '@/server/services/author'

beforeEach(resetMockState)

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const ADMIN = viewerOf('u-thu-ha', 'admin')

it('đủ 30 ngày giờ Việt Nam, mới nhất trên cùng, ngày trống là 0', async () => {
  const { days } = await getAdminStats(ADMIN)
  const now = new Date()
  expect(days.map((d) => d.day)).toEqual(Array.from({ length: 30 }, (_, i) => vnDay(now, i)))
  for (const d of days) for (const k of ['users', 'stories', 'chapters', 'comments', 'reviews', 'views'] as const) expect(d[k]).toBeGreaterThanOrEqual(0)
  // Only reads are seeded relative to today; seeded chapters have fixed dates and leave the window as time passes.
  expect(days.reduce((n, d) => n + d.views, 0)).toBeGreaterThan(0)
})

it('truyện mới, chương mới, bình luận và lượt đọc hôm nay được đếm vào ngày hôm nay', async () => {
  const before = (await getAdminStats(ADMIN)).days[0]
  const story = await createStory(viewerOf('u1', 'author'), { title: 'Zyx Thống Kê', type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'x', coverKey: null })
  const chapter = await createChapter('kiem-tam-id', viewerOf('u1', 'author'), { n: 501, title: 'Mới', paragraphs: ['a'] })
  await publishChapter(chapter.id, viewerOf('u1', 'author'))
  const today = vnDay(new Date())
  await getRepo().incrementViews('kiem-tam-id', today)
  await getRepo().insertComment({ storyId: 'kiem-tam-id', parentId: null, user: { id: 'u-kiem-khach', name: 'x', avatarUrl: null }, body: 'Hay quá', chapterN: null, createdAt: new Date().toISOString() })
  const after = (await getAdminStats(ADMIN)).days[0]
  expect(story.id).toBeTruthy()
  expect(after).toMatchObject({ day: today, stories: before.stories + 1, chapters: before.chapters + 1, comments: before.comments + 1, views: before.views + 1 })
})

it('10 truyện đọc nhiều nhất 7 ngày, gồm cả 18+', async () => {
  const { top } = await getAdminStats(ADMIN)
  expect(top.length).toBe(10)
  const views = top.map((s) => s.periodViews)
  expect(views).toEqual([...views].sort((a, b) => b - a))
  const all = await getRepo().queryStories({ showAdult: true }, 'views', { page: 1, pageSize: 10 }, vnDay(new Date(), 6))
  expect(top.map((s) => s.slug)).toEqual(all.rows.map((s) => s.slug))
})

it('chỉ admin xem được', async () => {
  for (const role of ['mod', 'author', 'reader'] as const) {
    await expect(getAdminStats(viewerOf('u1', role))).rejects.toMatchObject({ status: 403 })
  }
})
