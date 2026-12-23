import { getRepo } from '@/server/repo'
import { PRESETS } from '@truyenoi/api/story-query'
import { resetMockState } from '@/server/mock/repo'
import { getRelated, getStory, queryStories } from '@/server/services/stories'

beforeEach(resetMockState)

it('lọc hoàn thành', async () => { const r = await queryStories({ status: 'completed' }); expect(r.items.length).toBeGreaterThan(0); expect(r.items.every(s => s.status === 'completed')).toBe(true) })
it('xem nhiều xếp giảm dần', async () => { const r = await queryStories({ sort: 'views' }); expect(r.items[0].slug).toBe('mua-ha-nam-ay') })
it('audio = truyện có audio', async () => { const r = await queryStories({ type: 'audio', pageSize: 50 }); expect(r.items.length).toBeGreaterThan(0); expect(r.items.every(s => s.hasAudio)).toBe(true) })
it('tìm không dấu khớp tên và tác giả', async () => { expect((await queryStories({ q: 'KIEM tam' })).items[0].slug).toBe('kiem-tam-van-dao'); expect((await queryStories({ q: 'thanh phong' })).total).toBeGreaterThan(0) })
it('nhiều thể loại là AND', async () => { const r = await queryStories({ genres: ['tien-hiep', 'hanh-dong'] }); expect(r.total).toBeGreaterThan(0); expect(r.items.every(s => ['tien-hiep', 'hanh-dong'].every(g => s.genres.some(x => x.slug === g)))).toBe(true) })
it('phân trang 20 và hasMore', async () => { const r = await queryStories({}); expect(r.items).toHaveLength(20); expect(r.total).toBe(72); expect(r.hasMore).toBe(true) })
it('pageSize tối đa 50', async () => { expect((await queryStories({ pageSize: 500 })).items).toHaveLength(50) })
it('mặc định xếp theo mới cập nhật', async () => { const u = (await queryStories({})).items.map(s => s.updatedAt); expect(u).toEqual([...u].sort().reverse()) })
it('preset BTV và dịch', async () => {
  expect((await queryStories(PRESETS.btv.query)).items.every(s => s.editorPick)).toBe(true)
  expect((await queryStories({ ...PRESETS.dich.query, pageSize: 50 })).items.every(s => s.translated)).toBe(true)
})
it('chương mới nhất 5 cái, mới trước', async () => { const s = await getStory('kiem-tam-van-dao', null); expect(s!.latestChapters.map(c => c.n)).toEqual([500, 499, 498, 497, 496]) })
it('chương có audio đầu tiên bỏ qua chương không có audio', async () => {
  // Mock audio skips chapters with n % 3 === 1, so chapter 1 has none.
  expect((await getStory('kiem-tam-van-dao', null))!.firstAudioN).toBe(2)
  const noAudio = (await queryStories({ pageSize: 50 })).items.find((x) => !x.hasAudio)!
  expect((await getStory(noAudio.slug, null))!.firstAudioN).toBeNull()
})
it('khách không có viewer', async () => { expect((await getStory('kiem-tam-van-dao', null))!.viewer).toBeNull() })
it('viewer u1 có tiến độ và theo dõi', async () => { const v = (await getStory('kiem-tam-van-dao', 'u1'))!.viewer!; expect(v.following).toBe(true); expect(v.readChapter).toBe(312) })
it('không có truyện thì null', async () => { expect(await getStory('khong-co', null)).toBeNull() })
it('liên quan: cùng tác giả trước, tối đa 10', async () => {
  const r = await getRelated('kiem-tam-van-dao')
  expect(r.length).toBeLessThanOrEqual(10)
  expect(r.some(s => s.slug === 'kiem-tam-van-dao')).toBe(false)
})

it('sắp xếp đánh giá cao và mới nhất', async () => {
  // Stories with 3+ ratings come first, so a single 5-star review cannot top the list; each group by rating.
  const all = [...(await queryStories({ sort: 'rating', pageSize: 50 })).items, ...(await queryStories({ sort: 'rating', pageSize: 50, page: 2 })).items]
  const enough = all.map(s => s.ratingCount >= 3)
  expect(enough).toEqual([...enough].sort((a, b) => Number(b) - Number(a)))
  expect(enough).toContain(true); expect(enough).toContain(false)
  for (const group of [all.filter(s => s.ratingCount >= 3), all.filter(s => s.ratingCount < 3)]) {
    const r = group.map(s => s.rating)
    expect(r).toEqual([...r].sort((a, b) => b - a))
  }
  const c = (await queryStories({ sort: 'newest', pageSize: 50 })).items.map(s => s.createdAt)
  expect(c).toEqual([...c].sort().reverse())
})
it('lọc số chương, tác giả, loại', async () => {
  const r = await queryStories({ minChapters: 100, maxChapters: 200, pageSize: 50 })
  expect(r.items.length).toBeGreaterThan(0)
  expect(r.items.every(s => s.chapterCount >= 100 && s.chapterCount <= 200)).toBe(true)
  const a = await queryStories({ author: 'Lăng Vân', pageSize: 50 })
  expect(a.total).toBeGreaterThan(1)
  expect(a.items.every(s => s.author.name === 'Lăng Vân')).toBe(true)
  expect((await queryStories({ author: a.items[0].author.id, pageSize: 50 })).total).toBe(a.total)
  expect((await queryStories({ type: 'text', pageSize: 50 })).items.every(s => s.type === 'text')).toBe(true)
  expect((await queryStories({ type: 'comic', pageSize: 50 })).items.every(s => s.type === 'comic')).toBe(true)
})
it('liên quan: cùng tác giả đứng trước cùng thể loại', async () => {
  const me = (await queryStories({ q: 'Huyết Kiếm Ca' })).items[0]
  const r = await getRelated(me.slug)
  const same = r.map(s => s.author.id === me.author.id)
  expect(same[0]).toBe(true)
  expect(same.lastIndexOf(true)).toBeLessThan(same.indexOf(false) === -1 ? Infinity : same.indexOf(false))
})
it('sửa đối tượng trả về không đổi dữ liệu', async () => {
  const s = (await getStory('kiem-tam-van-dao', null))!
  s.title = 'đã sửa'; s.genres.push({ slug: 'x', name: 'x' }); s.author.name = 'x'
  const r = (await queryStories({ q: 'kiem tam' })).items[0]
  r.genres.length = 0
  const again = (await getStory('kiem-tam-van-dao', null))!
  expect([again.title, again.genres.length, again.author.name]).toEqual(['Kiếm Tâm Vấn Đạo', 3, 'Thanh Phong'])
})

it('storyGate: truyện có thì mở, slug lạ thì null', async () => {
  const { storyGate } = await import('@/server/services/stories')
  expect(await storyGate('kiem-tam-van-dao', false)).toBe('open')
  expect(await storyGate('khong-co-truyen-nay', false)).toBeNull()
})

it('toSummary sao chép author và genres, không giữ tham chiếu tới dòng gốc', async () => {
  const { toSummary } = await import('@/server/services/shared')
  const row = (await getRepo().findStoryBySlug('kiem-tam-van-dao'))!
  const s = toSummary(row)
  expect(s.author).toEqual(row.author)
  expect(s.author).not.toBe(row.author)
  expect(s.genres[0]).not.toBe(row.genres[0])
})

describe('xếp hạng theo khoảng', () => {
  const top = async (period?: 'day' | 'week' | 'month') => (await queryStories({ sort: 'views', period, pageSize: 50 })).items
  const viewsOf = async (title: string, period: 'day' | 'week' | 'month') => (await queryStories({ q: title, sort: 'views', period })).items[0]

  it('ngày, tuần, tháng, tất cả có bốn truyện đứng đầu khác nhau', async () => {
    expect((await top('day'))[0].slug).toBe('robot-va-meo')
    expect((await top('week'))[0].slug).toBe('hiep-khach-phuong-nam')
    expect((await top('month'))[0].slug).toBe('hoc-vien-tinh-linh')
    expect((await top())[0].slug).toBe('mua-ha-nam-ay')
  })
  it('periodViews chỉ có khi xếp theo lượt đọc và có khoảng, không tăng dọc danh sách', async () => {
    for (const period of ['day', 'week', 'month'] as const) {
      const pv = (await top(period)).map((s) => s.periodViews)
      expect(pv.every((n) => typeof n === 'number')).toBe(true)
      expect(pv).toEqual([...pv].sort((a, b) => b! - a!))
    }
    expect((await top()).every((s) => s.periodViews === undefined)).toBe(true)
    const rated = await queryStories({ sort: 'rating', period: 'week', pageSize: 50 })
    expect(rated.items.every((s) => s.periodViews === undefined)).toBe(true)
    expect(rated.items.map((s) => s.slug)).toEqual((await queryStories({ sort: 'rating', pageSize: 50 })).items.map((s) => s.slug))
  })
  it('truyện 0 lượt trong khoảng vẫn có, xếp sau theo tổng lượt đọc', async () => {
    const all = [...(await queryStories({ sort: 'views', period: 'day', pageSize: 50 })).items, ...(await queryStories({ sort: 'views', period: 'day', pageSize: 50, page: 2 })).items]
    expect(all).toHaveLength(72)
    const zero = all.filter((s) => s.periodViews === 0)
    expect(zero.length).toBeGreaterThan(0)
    expect(all.slice(-zero.length)).toEqual(zero)
    const v = zero.map((s) => s.views)
    expect(v).toEqual([...v].sort((a, b) => b - a))
  })
  it('đọc một chương cộng vào lượt hôm nay và tổng lượt đọc', async () => {
    const { getChapter } = await import('@/server/services/chapters')
    const before = await viewsOf('Quán Trọ Cuối Đường', 'day')
    await getChapter(before.slug, 1)
    const after = await viewsOf('Quán Trọ Cuối Đường', 'day')
    expect(after.periodViews).toBe(before.periodViews! + 1)
    expect(after.views).toBe(before.views + 1)
    expect((await viewsOf('Quán Trọ Cuối Đường', 'month')).periodViews).toBeGreaterThan(after.periodViews!)
  })
})
