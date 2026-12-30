import type { Me, Role } from '@truyenoi/api/types'
import { vnDay } from '@/lib/vn-day'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { createStory } from '@/server/services/author'
import { getAuthorStats, getStoryStats } from '@/server/services/author-stats'

beforeEach(resetMockState)

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const U1 = viewerOf('u1', 'author')
const KHAC = viewerOf('u-khac', 'author')

const newStory = () => createStory(U1, { title: 'Zyx Thống Kê', type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'x', coverKey: null })
const publishAt = async (storyId: string, n: number, at: string) => {
  const c = await getRepo().insertChapter({ storyId, n, title: `Chương ${n}`, paragraphs: ['a'], now: at })
  await getRepo().publishChapter(c.id, at)
}

describe('getAuthorStats', () => {
  it('đủ 30 ngày, mới nhất trên cùng; mỗi loại vào đúng ngày của nó', async () => {
    const repo = getRepo()
    const now = new Date()
    // u1 also owns seeded stories, so the daily rows are compared with what they held before.
    const before = await getAuthorStats(U1)
    const s = await newStory()
    for (const back of [0, 0, 6, 7]) await repo.incrementViews(s.id, vnDay(now, back))
    await repo.setFollowing('u-khac', s.id, true)
    const user = { id: 'u-kiem-khach', name: 'x', avatarUrl: null }
    await repo.insertComment({ storyId: s.id, parentId: null, user, body: 'Hay quá', chapterN: null, createdAt: now.toISOString() })
    await repo.saveReview({ storyId: s.id, user, stars: 5, body: '', now: now.toISOString() })
    // Half past midnight in Vietnam is still the day before in UTC.
    await publishAt(s.id, 1, new Date(`${vnDay(now, 2)}T00:30:00+07:00`).toISOString())

    const after = await getAuthorStats(U1)
    expect(after.days.map((d) => d.day)).toEqual(Array.from({ length: 30 }, (_, i) => vnDay(now, i)))
    const diff = (i: number, k: 'views' | 'follows' | 'chapters' | 'comments' | 'reviews') => after.days[i][k] - before.days[i][k]
    expect([diff(0, 'views'), diff(6, 'views'), diff(7, 'views')]).toEqual([2, 1, 1])
    expect([diff(0, 'follows'), diff(0, 'comments'), diff(0, 'reviews')]).toEqual([1, 1, 1])
    expect([diff(2, 'chapters'), diff(3, 'chapters')]).toEqual([1, 0])
    expect(after.stories.find((x) => x.id === s.id)).toEqual({ id: s.id, title: 'Zyx Thống Kê', views7: 3, views30: 4, views: 4, followers: 1, rating: 5, ratingCount: 1 })
  })

  it('bỏ theo dõi thì không còn trong Theo dõi mới', async () => {
    const before = await getAuthorStats(U1)
    const s = await newStory()
    await getRepo().setFollowing('u-khac', s.id, true)
    await getRepo().setFollowing('u-khac', s.id, false)
    expect((await getAuthorStats(U1)).days[0].follows).toBe(before.days[0].follows)
  })

  it('không tính truyện của người khác', async () => {
    const before = await getAuthorStats(U1)
    await getRepo().incrementViews('long-vuong-id', vnDay(new Date()))
    expect(await getAuthorStats(U1)).toEqual(before)
  })

  it('truyện đọc nhiều nhất 30 ngày đứng đầu', async () => {
    const s = await newStory()
    // Seeded reads run into the thousands; without them a few reads decide the order.
    await getRepo().deleteDailyViews(vnDay(new Date(), -1))
    const day = vnDay(new Date())
    for (const id of ['hai-tac-id', s.id, s.id]) await getRepo().incrementViews(id, day)
    const { stories } = await getAuthorStats(U1)
    expect(stories.slice(0, 2).map((x) => x.id)).toEqual([s.id, 'hai-tac-id'])
    const reads = stories.map((x) => x.views30)
    expect(reads).toEqual([...reads].sort((a, b) => b - a))
  })

  it('tác giả chưa có truyện: 30 ngày số 0, danh sách rỗng', async () => {
    const { days, stories } = await getAuthorStats(KHAC)
    expect(stories).toEqual([])
    expect(days).toHaveLength(30)
    for (const d of days) expect(d).toEqual({ day: d.day, views: 0, follows: 0, chapters: 0, comments: 0, reviews: 0 })
  })

  it('chỉ tác giả và quản trị viên xem được', async () => {
    for (const role of ['reader', 'mod'] as const) await expect(getAuthorStats(viewerOf('u1', role))).rejects.toMatchObject({ status: 403 })
    await expect(getAuthorStats(null)).rejects.toMatchObject({ status: 401 })
    expect((await getAuthorStats(viewerOf('u-thu-ha', 'admin'))).days).toHaveLength(30)
  })
})

describe('getStoryStats', () => {
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
  const go = (userId: string, storyId: string, mode: 'read' | 'listen', n: number, at: string) =>
    getRepo().advanceProgress(userId, storyId, { mode, n, positionSec: 0, offset: null, page: null, force: false, at })

  it('đếm người đọc, người ở chương mới nhất và chỗ dừng', async () => {
    const s = await newStory()
    for (const n of [1, 2, 3]) await publishAt(s.id, n, daysAgo(20))
    await publishAt(s.id, 4, daysAgo(1))
    const old = daysAgo(15)
    await go('u-khac', s.id, 'read', 1, old)
    await go('u-lam-nhi', s.id, 'read', 1, old)
    await go('u-mai-chi', s.id, 'read', 2, old)
    // Only listens.
    await go('u-duc-huy', s.id, 'listen', 2, old)
    // Reads 1 but listens to 3: caught up until chapter 4 came out yesterday, so not someone who gave up.
    await go('u-kiem-khach', s.id, 'read', 1, old)
    await go('u-kiem-khach', s.id, 'listen', 3, old)
    await go('u-bao-ngoc', s.id, 'read', 2, daysAgo(0))
    await go('u-tuan-kiet', s.id, 'read', 4, daysAgo(0))
    // One day short of the two weeks.
    await go('u-phuong-linh', s.id, 'read', 1, daysAgo(13))
    const stats = await getStoryStats(s.id, U1)
    expect(stats).toMatchObject({ id: s.id, title: 'Zyx Thống Kê' })
    expect(stats.readers).toEqual({ readers: 8, caughtUp: 1, stopped: 4, stops: [{ n: 1, readers: 2 }, { n: 2, readers: 2 }] })
  })

  it('chỉ liệt kê 10 chương; bằng nhau thì chương nhỏ trước', async () => {
    const s = await newStory()
    for (let n = 1; n <= 12; n++) await publishAt(s.id, n, daysAgo(20))
    const readers = ['u1', 'u-khac', 'u-thu-ha', 'u-kiem-khach', 'u-lam-nhi', 'u-hoang-long', 'u-bao-ngoc', 'u-tuan-kiet', 'u-mai-chi', 'u-duc-huy', 'u-phuong-linh']
    for (const [i, id] of readers.entries()) await go(id, s.id, 'read', i + 1, daysAgo(15))
    const r = (await getStoryStats(s.id, U1)).readers
    expect(r.stopped).toBe(11)
    expect(r.stops).toEqual(Array.from({ length: 10 }, (_, i) => ({ n: i + 1, readers: 1 })))
  })

  it('chưa ai đọc: mọi số là 0', async () => {
    const s = await newStory()
    expect((await getStoryStats(s.id, U1)).readers).toEqual({ readers: 0, caughtUp: 0, stopped: 0, stops: [] })
  })

  it('bảng ngày chỉ gồm truyện này', async () => {
    const s = await newStory()
    await getRepo().incrementViews('hai-tac-id', vnDay(new Date()))
    await getRepo().incrementViews(s.id, vnDay(new Date()))
    const { days } = await getStoryStats(s.id, U1)
    expect(days).toHaveLength(30)
    expect(days.reduce((n, d) => n + d.views, 0)).toBe(1)
  })

  it('tác giả khác bị chặn, quản trị viên xem được', async () => {
    await expect(getStoryStats('kiem-tam-id', KHAC)).rejects.toMatchObject({ status: 403 })
    await expect(getStoryStats('khong-co', U1)).rejects.toMatchObject({ status: 404 })
    expect((await getStoryStats('kiem-tam-id', viewerOf('u-thu-ha', 'admin'))).days).toHaveLength(30)
  })
})
