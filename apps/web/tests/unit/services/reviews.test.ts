import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { deleteReview, listReviews, reportReview, saveReview } from '@/server/services/reviews'
import { getStory, queryStories } from '@/server/services/stories'

beforeEach(resetMockState)

// u1 (Minh An) owns kiem-tam, has read tho-san up to 20 and has never opened quan-tro.
const READ = 'tho-san-bong-dem'

it('truyện mẫu có review, số sao là trung bình, mới sửa trước', async () => {
  const s = (await getStory('kiem-tam-van-dao', null))!
  const all = (await listReviews('kiem-tam-van-dao'))!
  expect(s.ratingCount).toBe(4)
  expect(all.total).toBe(4)
  expect(s.rating).toBe(all.items.reduce((n, r) => n + r.stars, 0) / 4)
  const t = all.items.map((r) => r.updatedAt)
  expect(t).toEqual([...t].sort().reverse())
  expect((await listReviews('kiem-tam-van-dao', { pageSize: 3 }))!.items).toHaveLength(3)
  expect(await listReviews('khong-co')).toBeNull()
  // Some seeded story has nobody's review: its rating is 0, not a made-up number.
  const last = (await queryStories({ sort: 'rating', pageSize: 50, page: 2 })).items.at(-1)!
  expect([last.ratingCount, last.rating]).toEqual([0, 0])
})

it('chấm, chấm lại là sửa, xóa: số sao và lượt tính lại', async () => {
  const before = (await getStory(READ, null))!
  const r = await saveReview(READ, 'u1', { stars: 5, body: '  hay lắm  ' })
  expect(r).toMatchObject({ stars: 5, body: 'hay lắm', user: { id: 'u1', name: 'Minh An' } })
  const sum = before.rating * before.ratingCount
  let s = (await getStory(READ, null))!
  expect(s.ratingCount).toBe(before.ratingCount + 1)
  expect(s.rating).toBeCloseTo((sum + 5) / (before.ratingCount + 1), 10)
  const again = await saveReview(READ, 'u1', { stars: 1 })
  expect(again.id).toBe(r.id)
  expect(again.body).toBe('')
  s = (await getStory(READ, null))!
  expect(s.ratingCount).toBe(before.ratingCount + 1)
  expect(s.rating).toBeCloseTo((sum + 1) / (before.ratingCount + 1), 10)
  expect((await listReviews(READ))!.items[0].id).toBe(r.id)
  await deleteReview(READ, 'u1')
  await deleteReview(READ, 'u1')
  s = (await getStory(READ, null))!
  expect([s.ratingCount, s.rating]).toEqual([before.ratingCount, before.rating])
})

it('hết review thì số sao về 0', async () => {
  const empty = (await queryStories({ sort: 'rating', pageSize: 50, page: 2 })).items.at(-1)!
  expect(empty.ratingCount).toBe(0)
  await getRepo().setProgress('u1', empty.id, { read: 1, readOffset: null, readPage: null, listen: null, listenPositionSec: null, lastReadAt: new Date().toISOString() })
  await saveReview(empty.slug, 'u1', { stars: 4 })
  expect((await getStory(empty.slug, null))!).toMatchObject({ rating: 4, ratingCount: 1 })
  await deleteReview(empty.slug, 'u1')
  expect((await getStory(empty.slug, null))!).toMatchObject({ rating: 0, ratingCount: 0 })
})

it('khách 401, truyện không có 404, sao và nhận xét sai 400, tác giả và chưa đọc 403', async () => {
  await expect(saveReview(READ, null, { stars: 5 })).rejects.toMatchObject({ status: 401 })
  await expect(deleteReview(READ, null)).rejects.toMatchObject({ status: 401 })
  await expect(saveReview('khong-co', 'u1', { stars: 5 })).rejects.toMatchObject({ status: 404 })
  for (const stars of [0, 6, 4.5, Number.NaN]) {
    await expect(saveReview(READ, 'u1', { stars })).rejects.toMatchObject({ status: 400, fields: { stars: 'Chọn từ 1 đến 5 sao' } })
  }
  await expect(saveReview(READ, 'u1', { stars: 5, body: 'x'.repeat(2001) })).rejects.toMatchObject({ status: 400, fields: { body: 'Nhận xét tối đa 2000 ký tự' } })
  // Surrounding spaces do not count towards the limit.
  await expect(saveReview(READ, 'u1', { stars: 5, body: ` ${'x'.repeat(2000)} ` })).resolves.toMatchObject({ stars: 5 })
  await expect(saveReview('kiem-tam-van-dao', 'u1', { stars: 5 })).rejects.toMatchObject({ status: 403, message: 'Bạn không thể chấm truyện của chính mình' })
  await expect(saveReview('quan-tro-cuoi-duong', 'u1', { stars: 5 })).rejects.toMatchObject({ status: 403, message: 'Đọc ít nhất 1 chương để chấm điểm' })
})

it('nghe một chương cũng được chấm', async () => {
  const s = (await getStory('quan-tro-cuoi-duong', null))!
  await getRepo().setProgress('u1', s.id, { read: null, readOffset: null, readPage: null, listen: 2, listenPositionSec: 0, lastReadAt: new Date().toISOString() })
  await expect(saveReview('quan-tro-cuoi-duong', 'u1', { stars: 3 })).resolves.toMatchObject({ stars: 3 })
})

it('viewer có review và canReview', async () => {
  expect((await getStory(READ, 'u1'))!.viewer).toMatchObject({ review: null, canReview: true, isOwner: false })
  expect((await getStory('kiem-tam-van-dao', 'u1'))!.viewer).toMatchObject({ review: null, canReview: false, isOwner: true })
  expect((await getStory('quan-tro-cuoi-duong', 'u1'))!.viewer).toMatchObject({ review: null, canReview: false })
  const r = await saveReview(READ, 'u1', { stars: 4, body: 'ổn' })
  expect((await getStory(READ, 'u1'))!.viewer!.review).toEqual(r)
})

it('báo cáo review: id lạ 404, lý do rỗng 400, báo cáo lại không lỗi', async () => {
  const id = (await listReviews('kiem-tam-van-dao'))!.items[0].id
  await reportReview(id, 'u1', 'Nội dung không phù hợp')
  await reportReview(id, 'u1', 'Nội dung không phù hợp')
  await expect(reportReview('khong-co', 'u1', 'x')).rejects.toMatchObject({ status: 404 })
  await expect(reportReview(id, 'u1', '   ')).rejects.toMatchObject({ status: 400 })
  await expect(reportReview(id, null, 'x')).rejects.toMatchObject({ status: 401 })
})
