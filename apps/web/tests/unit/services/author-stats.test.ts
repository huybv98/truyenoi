import type { Me, Role } from '@truyenoi/api/types'
import { vnDay } from '@/lib/vn-day'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { createStory } from '@/server/services/author'
import { getAuthorStats } from '@/server/services/author-stats'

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
