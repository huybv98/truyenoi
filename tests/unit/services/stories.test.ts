import { PRESETS } from '@/lib/story-query'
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
it('khách không có viewer', async () => { expect((await getStory('kiem-tam-van-dao', null))!.viewer).toBeNull() })
it('viewer u1 có tiến độ và theo dõi', async () => { const v = (await getStory('kiem-tam-van-dao', 'u1'))!.viewer!; expect(v.following).toBe(true); expect(v.readChapter).toBe(312) })
it('không có truyện thì null', async () => { expect(await getStory('khong-co', null)).toBeNull() })
it('liên quan: cùng tác giả trước, tối đa 10', async () => {
  const r = await getRelated('kiem-tam-van-dao')
  expect(r.length).toBeLessThanOrEqual(10)
  expect(r.some(s => s.slug === 'kiem-tam-van-dao')).toBe(false)
})
