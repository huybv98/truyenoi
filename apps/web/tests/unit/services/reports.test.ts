import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { addComment, listComments, reportComment } from '@/server/services/comments'
import { dismissReports, hideReported, listReports } from '@/server/services/reports'
import { listReviews, reportReview, saveReview } from '@/server/services/reviews'
import { getStory } from '@/server/services/stories'

beforeEach(resetMockState)
afterEach(() => { vi.useRealTimers() })

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const ADMIN = viewerOf('u-thu-ha', 'admin')
const KIEM_TAM = 'kiem-tam-van-dao'
// Seed: Hoàng Long's comment on Kiếm Tâm has two reports, one review by Đức Huy has one.
const HOANG_LONG = 'u-hoang-long'
const seededComment = async () => (await listReports()).items.find((r) => r.kind === 'comment')!
const seededReview = async () => (await listReports()).items.find((r) => r.kind === 'review')!
const MUTED = /^Bạn tạm thời không bình luận được tới \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}$/

it('gộp theo nội dung: nhiều lượt trước, rồi báo cáo mới trước; có lý do, nội dung dài bị cắt', async () => {
  const seeded = await listReports()
  expect(seeded.items.map((r) => [r.kind, r.user.name, r.reportCount])).toEqual([['comment', 'Hoàng Long', 2], ['review', 'Đức Huy', 1]])
  expect(seeded.items[0]).toMatchObject({ story: { slug: KIEM_TAM, title: 'Kiếm Tâm Vấn Đạo' }, body: 'Mong có audio giọng nam.', stars: null })
  expect(seeded.items[0].reasons).toEqual(['Không liên quan tới truyện', 'Spam, lặp lại nhiều lần'])
  expect(seeded.items[1].stars).toBeGreaterThan(0)

  const long = await addComment(KIEM_TAM, 'u-kiem-khach', { body: 'x'.repeat(300) })
  await reportComment(long.id, 'u-lam-nhi', 'Spam')
  const list = await listReports()
  expect(list.total).toBe(3)
  // One report each: the newer report comes first.
  expect(list.items.map((r) => r.id)).toEqual([seeded.items[0].id, long.id, seeded.items[1].id])
  expect(list.items[1].body).toBe(`${'x'.repeat(200)}…`)
  expect((await listReports({ page: 2, pageSize: 2 })).items.map((r) => r.id)).toEqual([seeded.items[1].id])
})

it('ẩn bình luận gốc: mất cả trả lời, số bình luận giảm đúng số dòng, báo cáo hết', async () => {
  const root = await addComment(KIEM_TAM, 'u-kiem-khach', { body: 'Gốc' })
  await addComment(KIEM_TAM, 'u-lam-nhi', { body: 'Trả lời', parentId: root.id })
  await reportComment(root.id, 'u-mai-chi', 'Spam')
  const before = (await getStory(KIEM_TAM, null))!.commentCount
  await hideReported('comment', root.id, false, ADMIN)
  expect((await getStory(KIEM_TAM, null))!.commentCount).toBe(before - 2)
  expect((await listComments(KIEM_TAM))!.items.some((c) => c.id === root.id)).toBe(false)
  expect((await listReports()).items.some((r) => r.id === root.id)).toBe(false)
  await expect(hideReported('comment', root.id, false, ADMIN)).rejects.toMatchObject({ status: 404 })
})

it('ẩn một trả lời chỉ xóa trả lời đó', async () => {
  const root = await addComment(KIEM_TAM, 'u-kiem-khach', { body: 'Gốc' })
  const reply = await addComment(KIEM_TAM, 'u-lam-nhi', { body: 'Trả lời', parentId: root.id })
  await reportComment(reply.id, 'u-mai-chi', 'Spam')
  const before = (await getStory(KIEM_TAM, null))!.commentCount
  await hideReported('comment', reply.id, false, ADMIN)
  expect((await getStory(KIEM_TAM, null))!.commentCount).toBe(before - 1)
  expect((await listComments(KIEM_TAM))!.items.find((c) => c.id === root.id)!.replies).toEqual([])
})

it('ẩn review: số sao và lượt chấm tính lại', async () => {
  const r = await seededReview()
  const before = (await getStory(r.story!.slug, null))!
  await hideReported('review', r.id, false, ADMIN)
  const after = (await getStory(r.story!.slug, null))!
  const left = (await listReviews(r.story!.slug, { pageSize: 50 }))!.items
  expect(left.some((x) => x.id === r.id)).toBe(false)
  expect(after.ratingCount).toBe(before.ratingCount - 1)
  expect(after.rating).toBe(left.length ? left.reduce((n, x) => n + x.stars, 0) / left.length : 0)
})

it('ẩn kèm khóa: người viết 7 ngày không bình luận, không chấm được; sau đó lại được', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T10:00:00Z'))
  await hideReported('comment', (await seededComment()).id, true, ADMIN)
  expect(await getRepo().findMutedUntil(HOANG_LONG)).toBe('2026-12-20T10:00:00.000Z')
  await expect(addComment(KIEM_TAM, HOANG_LONG, { body: 'Lại đây' })).rejects.toMatchObject({ status: 403, message: expect.stringMatching(MUTED) })
  await expect(addComment(KIEM_TAM, HOANG_LONG, { body: 'Lại đây' })).rejects.toMatchObject({ message: 'Bạn tạm thời không bình luận được tới 17:00 20/12/2026' })
  await expect(saveReview(KIEM_TAM, HOANG_LONG, { stars: 5 })).rejects.toMatchObject({ status: 403, message: expect.stringMatching(MUTED) })
  // Others are not affected.
  await expect(addComment(KIEM_TAM, 'u-kiem-khach', { body: 'Bình thường' })).resolves.toMatchObject({ body: 'Bình thường' })
  vi.setSystemTime(new Date('2026-12-20T10:00:01Z'))
  await expect(addComment(KIEM_TAM, HOANG_LONG, { body: 'Hết khóa' })).resolves.toMatchObject({ body: 'Hết khóa' })
})

it('khóa mới ngắn hơn không rút ngắn khóa đang có', async () => {
  const later = '2027-01-20T00:00:00.000Z'
  const own = (await listReviews(KIEM_TAM, { pageSize: 50 }))!.items.find((r) => r.user.id === HOANG_LONG)!
  await reportReview(own.id, 'u-mai-chi', 'Spam')
  expect(await getRepo().hideReported('review', own.id, later)).toBe(true)
  await hideReported('comment', (await seededComment()).id, true, ADMIN)
  expect(await getRepo().findMutedUntil(HOANG_LONG)).toBe(later)
  expect(await getRepo().findMutedUntil('u-kiem-khach')).toBeNull()
})

it('bỏ qua: nội dung còn, báo cáo hết; xử lý lại là 409', async () => {
  const c = await seededComment()
  const before = (await getStory(KIEM_TAM, null))!.commentCount
  await dismissReports('comment', c.id, ADMIN)
  expect((await listReports()).items.map((r) => r.kind)).toEqual(['review'])
  expect((await listComments(KIEM_TAM))!.items.some((x) => x.id === c.id)).toBe(true)
  expect((await getStory(KIEM_TAM, null))!.commentCount).toBe(before)
  await expect(dismissReports('comment', c.id, ADMIN)).rejects.toMatchObject({ status: 409, message: 'Báo cáo này đã được xử lý' })
  await expect(hideReported('comment', c.id, false, ADMIN)).rejects.toMatchObject({ status: 409 })
  const r = await seededReview()
  await dismissReports('review', r.id, ADMIN)
  expect((await listReports()).total).toBe(0)
})

it('chỉ admin; nội dung không có là 404', async () => {
  const c = await seededComment()
  for (const role of ['reader', 'author'] as const) {
    await expect(hideReported('comment', c.id, false, viewerOf('u1', role))).rejects.toMatchObject({ status: 403 })
    await expect(dismissReports('comment', c.id, viewerOf('u1', role))).rejects.toMatchObject({ status: 403 })
  }
  await expect(hideReported('comment', c.id, false, null)).rejects.toMatchObject({ status: 401 })
  await expect(hideReported('review', 'khong-co', false, ADMIN)).rejects.toMatchObject({ status: 404 })
  await expect(dismissReports('comment', 'khong-co', ADMIN)).rejects.toMatchObject({ status: 404 })
  expect((await listReports()).total).toBe(2)
})
