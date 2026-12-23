// @vitest-environment node
import { GET as getAuthors } from '@/app/api/v1/authors/route'
import { POST as postReport } from '@/app/api/v1/comments/[id]/report/route'
import { GET as getMe } from '@/app/api/v1/me/route'
import { PUT as putFollow } from '@/app/api/v1/me/follows/[slug]/route'
import { POST as presign } from '@/app/api/v1/uploads/presign/route'
import { PUT as mockUpload } from '@/app/api/v1/mock-upload/[...key]/route'
import { GET } from '@/app/api/v1/stories/route'
import { paginated, storySummarySchema } from '@truyenoi/api/schemas'
import { GET as getChapterRoute } from '@/app/api/v1/stories/[slug]/chapters/[n]/route'
import { POST as postComment } from '@/app/api/v1/stories/[slug]/comments/route'
import { withRoute } from '@/server/http'

// Route handlers are called outside a request, so stand in for the cookie store (guest).
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }))

const ctx = <T extends object>(p: T) => ({ params: Promise.resolve(p) })
const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) })

const storyPage = paginated(storySummarySchema)
it('GET /stories 400 khi sort sai', async () => { const r = await GET(new Request('http://x/api/v1/stories?sort=abc')); expect(r.status).toBe(400); expect((await r.json()).error.code).toBe('VALIDATION_ERROR') })
it('GET /stories period: lượt theo khoảng khi xếp theo lượt đọc, giá trị lạ 400', async () => {
  const r = await GET(new Request('http://x/api/v1/stories?sort=views&period=week&pageSize=5'))
  expect(r.status).toBe(200)
  const body = storyPage.parse(await r.json())
  const pv = body.items.map((s) => s.periodViews)
  expect(pv.every((n) => typeof n === 'number')).toBe(true)
  expect(pv).toEqual([...pv].sort((a, b) => b! - a!))
  const bad = await GET(new Request('http://x/api/v1/stories?sort=views&period=year'))
  expect(bad.status).toBe(400)
  expect((await bad.json()).error.fields.period).toBeTruthy()
  // Without a period the field is absent, and older clients' schema still accepts the response.
  expect(storyPage.parse(await (await GET(new Request('http://x/api/v1/stories?sort=views'))).json()).items[0].periodViews).toBeUndefined()
})
it('GET /stories trả trang', async () => { const r = await GET(new Request('http://x/api/v1/stories?type=comic&pageSize=3')); expect(r.status).toBe(200); expect((await r.json()).items).toHaveLength(3) })
it('GET chương không tồn tại 404', async () => { const r = await getChapterRoute(new Request('http://x'), ctx({ slug: 'kiem-tam-van-dao', n: '9999' })); expect(r.status).toBe(404) })
it('n không phải số nguyên dương 404', async () => { const r = await getChapterRoute(new Request('http://x'), ctx({ slug: 'kiem-tam-van-dao', n: 'abc' })); expect(r.status).toBe(404) })
it('PUT follow khi là khách 401', async () => { const r = await putFollow(new Request('http://x', { method: 'PUT' }), ctx({ slug: 'kiem-tam-van-dao' })); expect(r.status).toBe(401) })
it('GET /me khách 401', async () => { expect((await getMe()).status).toBe(401) })
it('GET /authors gợi ý', async () => { const r = await getAuthors(new Request('http://x/api/v1/authors?q=a')); expect(r.status).toBe(200); expect(Array.isArray(await r.json())).toBe(true) })
it('khách gửi body hỏng vẫn nhận 401', async () => { const r = await postComment(new Request('http://x', { method: 'POST', body: '{' }), ctx({ slug: 'kiem-tam-van-dao' })); expect(r.status).toBe(401) })
it('báo cáo bình luận khi là khách 401', async () => { expect((await postReport(post({ reason: 'spam' }), ctx({ id: 'c1' }))).status).toBe(401) })
it('presign khi là khách 401', async () => { expect((await presign(post({ kind: 'cover', contentType: 'image/webp', sizeBytes: 10 }))).status).toBe(401) })
it('mock-upload trả 204 ở chế độ mock', async () => { expect((await mockUpload()).status).toBe(204) })
it('mock-upload 404 khi không phải mock', async () => {
  vi.stubEnv('MOCK', '0')
  try { expect((await mockUpload()).status).toBe(404) } finally { vi.unstubAllEnvs() }
})
it('lỗi lạ 500 INTERNAL không lộ stack nhưng được ghi log', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const r = await withRoute(async () => { throw new Error('boom') })()
  expect(log).toHaveBeenCalledOnce()
  log.mockRestore()
  expect(r.status).toBe(500)
  const j = await r.json()
  expect(j.error.code).toBe('INTERNAL'); expect(JSON.stringify(j)).not.toContain('boom')
})
