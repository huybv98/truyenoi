// @vitest-environment node
import { GET as getAuthors } from '@/app/api/v1/authors/route'
import { POST as postReport } from '@/app/api/v1/comments/[id]/report/route'
import { GET as getMe } from '@/app/api/v1/me/route'
import { PUT as putFollow } from '@/app/api/v1/me/follows/[slug]/route'
import { POST as presign } from '@/app/api/v1/uploads/presign/route'
import { PUT as mockUpload } from '@/app/api/v1/mock-upload/[...key]/route'
import { GET } from '@/app/api/v1/stories/route'
import { GET as getChapterRoute } from '@/app/api/v1/stories/[slug]/chapters/[n]/route'
import { POST as postComment } from '@/app/api/v1/stories/[slug]/comments/route'
import { errorResponse } from '@/server/http'

const ctx = <T extends object>(p: T) => ({ params: Promise.resolve(p) })
const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) })

it('GET /stories 400 khi sort sai', async () => { const r = await GET(new Request('http://x/api/v1/stories?sort=abc')); expect(r.status).toBe(400); expect((await r.json()).error.code).toBe('VALIDATION_ERROR') })
it('GET /stories trả trang', async () => { const r = await GET(new Request('http://x/api/v1/stories?type=comic&pageSize=3')); expect(r.status).toBe(200); expect((await r.json()).items).toHaveLength(3) })
it('GET chương không tồn tại 404', async () => { const r = await getChapterRoute(new Request('http://x'), ctx({ slug: 'kiem-tam-van-dao', n: '9999' })); expect(r.status).toBe(404) })
it('n không phải số nguyên dương 404', async () => { const r = await getChapterRoute(new Request('http://x'), ctx({ slug: 'kiem-tam-van-dao', n: 'abc' })); expect(r.status).toBe(404) })
it('PUT follow khi là khách 401', async () => { const r = await putFollow(new Request('http://x', { method: 'PUT' }), ctx({ slug: 'kiem-tam-van-dao' })); expect(r.status).toBe(401) })
it('GET /me khách 401', async () => { expect((await getMe()).status).toBe(401) })
it('GET /authors gợi ý', async () => { const r = await getAuthors(new Request('http://x/api/v1/authors?q=a')); expect(r.status).toBe(200); expect(Array.isArray(await r.json())).toBe(true) })
it('body JSON hỏng 400', async () => { const r = await postComment(new Request('http://x', { method: 'POST', body: '{' }), ctx({ slug: 'kiem-tam-van-dao' })); expect(r.status).toBe(400); expect((await r.json()).error.code).toBe('VALIDATION_ERROR') })
it('bình luận quá dài 400 kèm fields', async () => {
  const r = await postComment(post({ body: 'x'.repeat(2001) }), ctx({ slug: 'kiem-tam-van-dao' }))
  expect(r.status).toBe(400); expect((await r.json()).error.fields).toHaveProperty('body')
})
it('báo cáo bình luận khi là khách 401', async () => { expect((await postReport(post({ reason: 'spam' }), ctx({ id: 'c1' }))).status).toBe(401) })
it('presign khi là khách 401', async () => { expect((await presign(post({ kind: 'cover', contentType: 'image/webp', sizeBytes: 10 }))).status).toBe(401) })
it('mock-upload nhận body trả 204', async () => { expect((await mockUpload(new Request('http://x', { method: 'PUT', body: 'abc' }))).status).toBe(204) })
it('lỗi lạ 500 INTERNAL không lộ stack', async () => {
  const r = errorResponse(new Error('boom'))
  expect(r.status).toBe(500)
  const j = await r.json()
  expect(j.error.code).toBe('INTERNAL'); expect(JSON.stringify(j)).not.toContain('boom')
})
