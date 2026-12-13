// @vitest-environment node
import { POST as postComment } from '@/app/api/v1/stories/[slug]/comments/route'
import { PUT as putProgress } from '@/app/api/v1/me/progress/[slug]/route'
import { GET as getNotifications } from '@/app/api/v1/me/notifications/route'
import { PUT as readOne } from '@/app/api/v1/me/notifications/[id]/read/route'
import { PUT as readAll } from '@/app/api/v1/me/notifications/read/route'
import { POST as presign } from '@/app/api/v1/uploads/presign/route'
import { DELETE as deleteStoryRoute } from '@/app/api/v1/admin/stories/[id]/route'
import { GET as listReviewsRoute } from '@/app/api/v1/stories/[slug]/reviews/route'
import { DELETE as deleteReviewRoute, PUT as putReview } from '@/app/api/v1/me/reviews/[slug]/route'
import { POST as reportReviewRoute } from '@/app/api/v1/reviews/[id]/report/route'
import { resetMockState } from '@/server/mock/repo'

let role: 'reader' | 'author' | 'admin' = 'author'
vi.mock('@/server/session', () => ({
  getViewer: async () => ({ id: role === 'admin' ? 'u-khac' : 'u1', name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null }),
}))

beforeEach(() => { resetMockState(); role = 'author' })
const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) })

it('presign trả URL giả', async () => {
  const r = await presign(post({ kind: 'cover', contentType: 'image/webp', sizeBytes: 1000 }))
  expect(r.status).toBe(200)
  const j = await r.json()
  expect(j.uploadUrl).toBe(`/api/v1/mock-upload/${j.key}`)
})
it('presign: quá cỡ 413, sai loại 400', async () => {
  const big = await presign(post({ kind: 'audio', contentType: 'audio/mpeg', sizeBytes: 31 * 1024 ** 2 }))
  expect(big.status).toBe(413)
  expect((await big.json()).error.code).toBe('QUOTA_EXCEEDED')
  const type = await presign(post({ kind: 'page', contentType: 'image/png', sizeBytes: 10 }))
  expect(type.status).toBe(400)
  expect((await type.json()).error.code).toBe('VALIDATION_ERROR')
})
it('đã đăng nhập gửi body hỏng 400', async () => {
  const slug = { params: Promise.resolve({ slug: 'kiem-tam-van-dao' }) }
  const bad = await postComment(post({ body: 'x'.repeat(2001) }), slug)
  expect(bad.status).toBe(400); expect((await bad.json()).error.fields).toHaveProperty('body')
  expect((await postComment(new Request('http://x', { method: 'POST', body: '{' }), slug)).status).toBe(400)
  expect((await putProgress(new Request('http://x', { method: 'PUT', body: '{}' }), slug)).status).toBe(400)
})
it('route admin trả 403 cho tác giả', async () => {
  expect((await deleteStoryRoute(new Request('http://x', { method: 'DELETE' }), { params: Promise.resolve({ id: 's1' }) })).status).toBe(403)
})

it('đánh dấu thông báo đã đọc: một dòng 204, id lạ 404, đọc hết 204; GET có unreadCount', async () => {
  const put = () => new Request('http://x', { method: 'PUT' })
  const unread = async () => (await (await getNotifications(new Request('http://x'))).json()).unreadCount
  expect(await unread()).toBe(2)
  expect((await readOne(put(), { params: Promise.resolve({ id: 'n1' }) })).status).toBe(204)
  expect(await unread()).toBe(1)
  const missing = await readOne(put(), { params: Promise.resolve({ id: 'khong-co' }) })
  expect(missing.status).toBe(404); expect((await missing.json()).error.code).toBe('NOT_FOUND')
  expect((await readAll()).status).toBe(204)
  expect(await unread()).toBe(0)
})

it('đánh giá: liệt kê, chấm, sai dữ liệu 400, chấm truyện của mình 403, xóa 204 hai lần, báo cáo 204', async () => {
  const ctx = (slug: string) => ({ params: Promise.resolve({ slug }) })
  const list = await listReviewsRoute(new Request('http://x?page=1'), ctx('kiem-tam-van-dao'))
  expect(list.status).toBe(200)
  const page = await list.json()
  expect(page).toMatchObject({ total: 4, page: 1, hasMore: false })
  expect((await listReviewsRoute(new Request('http://x'), ctx('khong-co'))).status).toBe(404)

  const put = (body: unknown) => new Request('http://x', { method: 'PUT', body: JSON.stringify(body) })
  const ok = await putReview(put({ stars: 4, body: 'ổn' }), ctx('tho-san-bong-dem'))
  expect(ok.status).toBe(200)
  expect(await ok.json()).toMatchObject({ stars: 4, body: 'ổn', user: { id: 'u1' } })
  const bad = await putReview(put({ stars: 9 }), ctx('tho-san-bong-dem'))
  expect(bad.status).toBe(400); expect((await bad.json()).error.fields).toHaveProperty('stars')
  expect((await putReview(put({ stars: '5' }), ctx('tho-san-bong-dem'))).status).toBe(400)
  const own = await putReview(put({ stars: 5 }), ctx('kiem-tam-van-dao'))
  expect(own.status).toBe(403); expect((await own.json()).error.message).toBe('Bạn không thể chấm truyện của chính mình')
  const unread = await putReview(put({ stars: 5 }), ctx('quan-tro-cuoi-duong'))
  expect(unread.status).toBe(403); expect((await unread.json()).error.message).toBe('Đọc ít nhất 1 chương để chấm điểm')
  expect((await putReview(put({ stars: 5 }), ctx('khong-co'))).status).toBe(404)

  const del = () => new Request('http://x', { method: 'DELETE' })
  expect((await deleteReviewRoute(del(), ctx('tho-san-bong-dem'))).status).toBe(204)
  expect((await deleteReviewRoute(del(), ctx('tho-san-bong-dem'))).status).toBe(204)

  const report = (id: string) => reportReviewRoute(post({ reason: 'Nội dung không phù hợp' }), { params: Promise.resolve({ id }) })
  expect((await report(page.items[0].id)).status).toBe(204)
  expect((await report('khong-co')).status).toBe(404)
})
