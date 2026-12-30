// @vitest-environment node
import { POST as createStoryRoute } from '@/app/api/v1/author/stories/route'
import { GET as sameTitleRoute } from '@/app/api/v1/author/same-title/route'
import { DELETE as deleteStoryRoute } from '@/app/api/v1/admin/stories/[id]/route'
import { GET as listModerationRoute } from '@/app/api/v1/admin/stories/route'
import { POST as approveStoryRoute } from '@/app/api/v1/admin/stories/[id]/approve/route'
import { POST as rejectStoryRoute } from '@/app/api/v1/admin/stories/[id]/reject/route'
import { GET as getApplicationRoute, POST as postApplicationRoute } from '@/app/api/v1/me/author-application/route'
import { GET as listApplicationsRoute } from '@/app/api/v1/admin/author-applications/route'
import { POST as approveApplicationRoute } from '@/app/api/v1/admin/author-applications/[id]/approve/route'
import { POST as rejectApplicationRoute } from '@/app/api/v1/admin/author-applications/[id]/reject/route'
import { PUT as putAudio } from '@/app/api/v1/author/chapters/[chapterId]/audio/route'
import { PATCH as patchChapter } from '@/app/api/v1/author/chapters/[chapterId]/route'
import { PATCH as patchStory } from '@/app/api/v1/author/stories/[id]/route'
import { GET as listChaptersRoute, POST as createChapterRoute } from '@/app/api/v1/author/stories/[id]/chapters/route'
import { DELETE as unscheduleRoute, POST as scheduleRoute } from '@/app/api/v1/author/chapters/[chapterId]/schedule/route'
import { POST as presign } from '@/app/api/v1/uploads/presign/route'
import { POST as postReport } from '@/app/api/v1/comments/[id]/report/route'
import { PATCH as patchUser } from '@/app/api/v1/admin/users/[id]/route'
import { DELETE as unbanRoute, PUT as banRoute } from '@/app/api/v1/admin/users/[id]/ban/route'
import { GET as listReportsRoute } from '@/app/api/v1/admin/reports/route'
import { POST as hideRoute } from '@/app/api/v1/admin/reports/[kind]/[id]/hide/route'
import { POST as dismissRoute } from '@/app/api/v1/admin/reports/[kind]/[id]/dismiss/route'
import { POST as postClaimRoute } from '@/app/api/v1/stories/[slug]/copyright-claims/route'
import { GET as listClaimsRoute } from '@/app/api/v1/admin/copyright-claims/route'
import { POST as removeClaimRoute } from '@/app/api/v1/admin/copyright-claims/[id]/remove/route'
import { POST as dismissClaimRoute } from '@/app/api/v1/admin/copyright-claims/[id]/dismiss/route'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { getViewer } from '@/server/session'
import { listDuplicates, updateUser } from '@/server/services/admin'

// Real getViewer: only the cookie store is faked, so the role really comes from the cookie.
let cookie: string | undefined
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => (cookie === undefined ? undefined : { value: cookie }) }) }))

beforeEach(() => { resetMockState(); cookie = undefined; delete process.env.MOCK })
afterEach(() => { delete process.env.MOCK })

const req = (method: string, body?: unknown) => new Request('http://x', { method, body: body === undefined ? undefined : JSON.stringify(body) })
const idCtx = (id: string) => ({ params: Promise.resolve({ id }) })
const viewerAdmin = { id: 'u-khac', name: 'x', email: 'x@x', avatarUrl: null, role: 'admin' as const, showAdult: false, readerSettings: null }
const storyBody = { title: 'Truyện Mới', type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'mô tả', coverKey: null }

it('cookie admin xóa được truyện trùng', async () => {
  cookie = 'admin'
  const dup = (await listDuplicates())[0]
  expect((await deleteStoryRoute(req('DELETE'), idCtx(dup.story.id))).status).toBe(204)
})
it('GET /author/same-title: reader 403, tác giả 200, loại lạ 400', async () => {
  const get = (type: string) => sameTitleRoute(new Request(`http://x/api/v1/author/same-title?title=${encodeURIComponent('Mùa Hạ Năm Ấy')}&type=${type}`))
  cookie = 'reader'
  expect((await get('text')).status).toBe(403)
  cookie = 'author'
  const r = await get('text')
  expect(r.status).toBe(200)
  expect(((await r.json()) as { slug: string }[])[0].slug).toBe('mua-ha-nam-ay')
  expect((await get('audio')).status).toBe(400)
})
it('cookie reader không gọi được API tác giả', async () => {
  cookie = 'reader'
  expect((await createStoryRoute(req('POST', storyBody))).status).toBe(403)
})
it('khóa và mở khóa tài khoản: 204 cả khi gọi lại; chính mình 403, admin khác 409, không có 404', async () => {
  const status = async (id: string, route = banRoute, method = 'PUT') => (await route(req(method), idCtx(id))).status
  expect(await status('u-duc-huy')).toBe(401)
  cookie = 'admin'
  expect([await status('u-duc-huy'), await status('u-duc-huy')]).toEqual([204, 204])
  expect((await getRepo().findUser('u-duc-huy'))!.bannedAt).not.toBeNull()
  expect([await status('u-duc-huy', unbanRoute, 'DELETE'), await status('u-duc-huy', unbanRoute, 'DELETE')]).toEqual([204, 204])
  expect((await getRepo().findUser('u-duc-huy'))!.bannedAt).toBeNull()
  expect(await status('u1')).toBe(403)
  await updateUser('u-duc-huy', { role: 'admin' }, viewerAdmin)
  expect(await status('u-duc-huy')).toBe(409)
  expect(await status('khong-co')).toBe(404)
})
it('cookie admin không đổi được vai trò của chính mình', async () => {
  cookie = 'admin'
  const r = await patchUser(req('PATCH', { role: 'reader' }), idCtx('u1'))
  expect(r.status).toBe(403)
  expect((await r.json()).error.code).toBe('FORBIDDEN')
  expect((await patchUser(req('PATCH', { audioQuotaBytes: 5 }), idCtx('u1'))).status).toBe(200)
})
it('hạ vai trò trong bảng quản trị không chặn phiên tác giả khác', async () => {
  cookie = 'author'
  expect((await createStoryRoute(req('POST', storyBody))).status).toBe(201)
})
// The MOCK=0 half lives in tests/db/committed/auth.test.ts: it needs Better Auth and Postgres.
it('getViewer đọc cookie ở chế độ mock', async () => {
  cookie = 'admin'
  process.env.MOCK = '1'
  expect((await getViewer())?.role).toBe('admin')
})

describe('khóa tải lên sai dạng bị từ chối 400', () => {
  const bad = ['https://evil.example/x.png', 'cover/../x.webp', 'cover/a.png', '']
  it.each(bad)('bìa %s', async (coverKey) => {
    cookie = 'author'
    const r = await createStoryRoute(req('POST', { ...storyBody, coverKey }))
    expect(r.status).toBe(400)
    expect((await r.json()).error.code).toBe('VALIDATION_ERROR')
  })
  it('bìa đúng dạng và URL mẫu có sẵn được nhận', async () => {
    cookie = 'author'
    expect((await createStoryRoute(req('POST', { ...storyBody, coverKey: 'cover/abc-1.webp' }))).status).toBe(201)
    expect((await createStoryRoute(req('POST', { ...storyBody, coverKey: '/mock/img/c-sea-0.svg' }))).status).toBe(201)
  })
  it('audio và trang', async () => {
    cookie = 'author'
    const ch = { params: Promise.resolve({ chapterId: 'kiem-tam-id:1' }) }
    expect((await putAudio(req('PUT', { key: 'https://x/a.mp3', durationSec: 1, sizeBytes: 1 }), ch)).status).toBe(400)
    expect((await putAudio(req('PUT', { key: 'audio/a.mp3', durationSec: 1, sizeBytes: 1 }), ch)).status).toBe(200)
    expect((await patchChapter(req('PATCH', { pageKeys: ['http://x/p.webp'] }), ch)).status).toBe(400)
  })
})

it('một chương tối đa 300 trang', async () => {
  cookie = 'author'
  const body = (n: number) => ({ n: 900, title: 'x', pageKeys: Array.from({ length: n }, (_, i) => `page/p-${i}.webp`) })
  const r = await createChapterRoute(req('POST', body(301)), idCtx('hai-tac-id'))
  expect(r.status).toBe(400)
  expect((await r.json()).error).toMatchObject({ code: 'VALIDATION_ERROR', fields: { pageKeys: 'Tối đa 300 trang mỗi chương' } })
  expect((await createChapterRoute(req('POST', body(300)), idCtx('hai-tac-id'))).status).toBe(201)
})

describe('vai trò được kiểm trước body', () => {
  const chCtx = { params: Promise.resolve({ chapterId: 'kiem-tam-id:1' }) }
  it('reader gửi body hỏng nhận 403 chứ không phải 400', async () => {
    cookie = 'reader'
    const bad = { title: 5 }
    expect((await createStoryRoute(req('POST', bad))).status).toBe(403)
    expect((await patchStory(req('PATCH', bad), idCtx('kiem-tam-id'))).status).toBe(403)
    expect((await createChapterRoute(req('POST', bad), idCtx('kiem-tam-id'))).status).toBe(403)
    expect((await patchChapter(req('PATCH', bad), chCtx)).status).toBe(403)
    expect((await putAudio(req('PUT', bad), chCtx)).status).toBe(403)
    expect((await presign(req('POST', bad))).status).toBe(403)
  })
  it('author gửi body hỏng vẫn nhận 400', async () => {
    cookie = 'author'
    expect((await createStoryRoute(req('POST', { title: 5 }))).status).toBe(400)
  })
})

it('vượt hạn mức audio khi gắn audio trả 413 QUOTA_EXCEEDED', async () => {
  cookie = 'author'
  await updateUser('u1', { audioQuotaBytes: 100 }, viewerAdmin)
  const r = await putAudio(req('PUT', { key: 'audio/a.mp3', durationSec: 1, sizeBytes: 1000 }), { params: Promise.resolve({ chapterId: 'kiem-tam-id:1' }) })
  expect(r.status).toBe(413)
  expect((await r.json()).error.code).toBe('QUOTA_EXCEEDED')
})

it('lý do báo cáo phải dài 1–500 ký tự ngay ở route', async () => {
  cookie = 'reader'
  const ctx = idCtx('c1')
  expect((await postReport(req('POST', { reason: '' }), ctx)).status).toBe(400)
  expect((await postReport(req('POST', { reason: 'x'.repeat(501) }), ctx)).status).toBe(400)
  expect((await postReport(req('POST', { reason: 'spam' }), ctx)).status).toBe(204)
})

it('chapterId hỏng mã hóa là 404, đã mã hóa %3A vẫn tìm được chương', async () => {
  cookie = 'author'
  const ctx = (chapterId: string) => ({ params: Promise.resolve({ chapterId }) })
  expect((await patchChapter(req('PATCH', { title: 'x' }), ctx('%E0%A4%A'))).status).toBe(404)
  expect((await patchChapter(req('PATCH', { title: 'x' }), ctx('kiem-tam-id%3A1'))).status).toBe(200)
})

it('số chương vượt kiểu integer của Postgres bị từ chối 400 thay vì lỗi máy chủ', async () => {
  cookie = 'author'
  const body = (n: number) => ({ n, title: 'x', pageKeys: ['page/p-0.webp'] })
  const r = await createChapterRoute(req('POST', body(2_147_483_648)), idCtx('hai-tac-id'))
  expect(r.status).toBe(400)
  expect((await r.json()).error).toMatchObject({ code: 'VALIDATION_ERROR', fields: { n: 'Số chương tối đa 2147483647' } })
  expect((await createChapterRoute(req('POST', body(2_147_483_647)), idCtx('hai-tac-id'))).status).toBe(201)
})

describe('duyệt truyện qua API', () => {
  it('tác giả bị 403 kể cả gửi body hỏng; admin: query sai 400, lý do trống 400, duyệt 204, lần hai 409', async () => {
    cookie = 'author'
    const { id } = await (await createStoryRoute(req('POST', storyBody))).json()
    expect((await listModerationRoute(new Request('http://x/api/v1/admin/stories'))).status).toBe(403)
    expect((await approveStoryRoute(req('POST'), idCtx(id))).status).toBe(403)
    expect((await rejectStoryRoute(req('POST', { note: 5 }), idCtx(id))).status).toBe(403)
    cookie = 'admin'
    expect((await listModerationRoute(new Request('http://x/api/v1/admin/stories?moderation=xyz'))).status).toBe(400)
    const list = await (await listModerationRoute(new Request('http://x/api/v1/admin/stories?moderation=pending'))).json()
    expect(list.items.map((s: { id: string }) => s.id)).toEqual([id])
    const bad = await rejectStoryRoute(req('POST', { note: '' }), idCtx(id))
    expect([bad.status, (await bad.json()).error.fields]).toEqual([400, { note: 'Nhập lý do từ chối' }])
    expect((await approveStoryRoute(req('POST'), idCtx(id))).status).toBe(204)
    expect((await approveStoryRoute(req('POST'), idCtx(id))).status).toBe(409)
  })
})

describe('đơn đăng ký tác giả qua API', () => {
  const app = { penName: 'Minh An Bút', intro: 'Tôi muốn đăng truyện.', sampleUrl: null }
  it('khách 401; độc giả gửi 201, gửi lại 409, xem đơn của mình; body sai kiểu 400', async () => {
    expect((await postApplicationRoute(req('POST', app))).status).toBe(401)
    expect((await getApplicationRoute()).status).toBe(401)
    cookie = 'reader'
    expect(await (await getApplicationRoute()).json()).toBeNull()
    expect((await postApplicationRoute(req('POST', { penName: 5 }))).status).toBe(400)
    const r = await postApplicationRoute(req('POST', app))
    expect(r.status).toBe(201)
    expect(await r.json()).toMatchObject({ penName: 'Minh An Bút', status: 'pending' })
    expect((await postApplicationRoute(req('POST', app))).status).toBe(409)
    expect(await (await getApplicationRoute()).json()).toMatchObject({ status: 'pending' })
  })
  it('chỉ admin liệt kê và quyết định; trạng thái lạ 400', async () => {
    cookie = 'author'
    expect((await listApplicationsRoute(new Request('http://x/api/v1/admin/author-applications'))).status).toBe(403)
    expect((await approveApplicationRoute(req('POST'), idCtx('a1'))).status).toBe(403)
    cookie = 'admin'
    expect((await listApplicationsRoute(new Request('http://x/api/v1/admin/author-applications?status=xyz'))).status).toBe(400)
    const list = await (await listApplicationsRoute(new Request('http://x/api/v1/admin/author-applications?status=pending'))).json()
    expect(list.items.map((a: { penName: string }) => a.penName)).toEqual(['Ngọc Bảo'])
    const bad = await rejectApplicationRoute(req('POST', { note: '' }), idCtx(list.items[0].id))
    expect([bad.status, (await bad.json()).error.fields]).toEqual([400, { note: 'Nhập lý do từ chối' }])
    expect((await approveApplicationRoute(req('POST'), idCtx(list.items[0].id))).status).toBe(204)
    expect((await approveApplicationRoute(req('POST'), idCtx(list.items[0].id))).status).toBe(409)
  })
})

describe('xử lý báo cáo qua API', () => {
  const itemCtx = (kind: string, id: string) => ({ params: Promise.resolve({ kind, id }) })
  it('chỉ admin; kind lạ 404; ẩn kèm khóa thì người viết bị khóa', async () => {
    cookie = 'reader'
    expect((await listReportsRoute(new Request('http://x/api/v1/admin/reports'))).status).toBe(403)
    expect((await hideRoute(req('POST', {}), itemCtx('comment', 'c5'))).status).toBe(403)
    expect((await dismissRoute(req('POST'), itemCtx('comment', 'c5'))).status).toBe(403)
    cookie = 'admin'
    const list = await (await listReportsRoute(new Request('http://x/api/v1/admin/reports?pageSize=1'))).json()
    expect(list).toMatchObject({ total: 2, items: [{ kind: 'comment', id: 'c5', reportCount: 2 }] })
    expect((await hideRoute(req('POST', {}), itemCtx('abc', 'c5'))).status).toBe(404)
    expect((await hideRoute(req('POST', { mute: 'yes' }), itemCtx('comment', 'c5'))).status).toBe(400)
    expect((await hideRoute(req('POST', { mute: true }), itemCtx('comment', 'c5'))).status).toBe(204)
    expect(await getRepo().findMutedUntil('u-hoang-long')).not.toBeNull()
    const review = (await (await listReportsRoute(new Request('http://x/api/v1/admin/reports'))).json()).items[0]
    expect((await dismissRoute(req('POST'), itemCtx('review', review.id))).status).toBe(204)
    expect((await dismissRoute(req('POST'), itemCtx('review', review.id))).status).toBe(409)
  })
})

describe('khiếu nại bản quyền qua API', () => {
  const claim = { name: 'Trần Văn Bản', email: 'ban@example.com', description: 'Tôi là tác giả gốc của truyện này.', evidenceUrl: null, confirm: true }
  const slugCtx = (slug: string) => ({ params: Promise.resolve({ slug }) })
  it('khách 401; độc giả gửi 201; body sai kiểu 400; chỉ admin liệt kê và quyết định', async () => {
    expect((await postClaimRoute(req('POST', claim), slugCtx('kiem-tam-van-dao'))).status).toBe(401)
    cookie = 'reader'
    expect((await postClaimRoute(req('POST', { ...claim, confirm: 'có' }), slugCtx('kiem-tam-van-dao'))).status).toBe(400)
    const r = await postClaimRoute(req('POST', claim), slugCtx('kiem-tam-van-dao'))
    expect(r.status).toBe(201)
    const { id } = await r.json()
    expect((await listClaimsRoute(new Request('http://x/api/v1/admin/copyright-claims'))).status).toBe(403)
    expect((await removeClaimRoute(req('POST'), idCtx(id))).status).toBe(403)
    expect((await dismissClaimRoute(req('POST'), idCtx(id))).status).toBe(403)
    cookie = 'admin'
    expect((await listClaimsRoute(new Request('http://x/api/v1/admin/copyright-claims?status=xyz'))).status).toBe(400)
    const list = await (await listClaimsRoute(new Request('http://x/api/v1/admin/copyright-claims?status=open'))).json()
    expect(list.items.map((c: { id: string }) => c.id)).toContain(id)
    expect((await dismissClaimRoute(req('POST'), idCtx(id))).status).toBe(204)
    expect((await removeClaimRoute(req('POST'), idCtx(id))).status).toBe(409)
  })
})

describe('hẹn giờ đăng qua API', () => {
  it('reader 403; thiếu at 400; hẹn rồi hủy hẹn; lọc status=scheduled', async () => {
    cookie = 'author'
    const created = await (await createChapterRoute(req('POST', { n: 901, title: 'Hẹn', paragraphs: ['a'] }), idCtx('kiem-tam-id'))).json()
    const ch = { params: Promise.resolve({ chapterId: created.id }) }
    const at = new Date(Date.now() + 3_600_000).toISOString()
    cookie = 'reader'
    expect((await scheduleRoute(req('POST', { at }), ch)).status).toBe(403)
    expect((await unscheduleRoute(req('DELETE'), ch)).status).toBe(403)
    cookie = 'author'
    expect((await scheduleRoute(req('POST', {}), ch)).status).toBe(400)
    const r = await scheduleRoute(req('POST', { at }), ch)
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ status: 'scheduled', scheduledAt: at })
    const list = await (await listChaptersRoute(new Request('http://x/api/v1/author/stories/kiem-tam-id/chapters?status=scheduled'), idCtx('kiem-tam-id'))).json()
    expect(list.items.map((c: { id: string }) => c.id)).toEqual([created.id])
    const d = await unscheduleRoute(req('DELETE'), ch)
    expect(d.status).toBe(200)
    expect(await d.json()).toMatchObject({ status: 'draft', scheduledAt: null })
  })
})
