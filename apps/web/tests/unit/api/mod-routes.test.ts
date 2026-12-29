// @vitest-environment node
import { DELETE as deleteStoryRoute, PATCH as patchStoryFlags } from '@/app/api/v1/admin/stories/[id]/route'
import { POST as restoreRoute } from '@/app/api/v1/admin/stories/[id]/restore/route'
import { POST as mergeRoute } from '@/app/api/v1/admin/stories/[id]/merge/route'
import { GET as listModerationRoute } from '@/app/api/v1/admin/stories/route'
import { POST as approveStoryRoute } from '@/app/api/v1/admin/stories/[id]/approve/route'
import { POST as rejectStoryRoute } from '@/app/api/v1/admin/stories/[id]/reject/route'
import { GET as listApplicationsRoute } from '@/app/api/v1/admin/author-applications/route'
import { POST as approveApplicationRoute } from '@/app/api/v1/admin/author-applications/[id]/approve/route'
import { GET as listUsersRoute } from '@/app/api/v1/admin/users/route'
import { PATCH as patchUser } from '@/app/api/v1/admin/users/[id]/route'
import { DELETE as unbanRoute, PUT as banRoute } from '@/app/api/v1/admin/users/[id]/ban/route'
import { DELETE as unmuteRoute } from '@/app/api/v1/admin/users/[id]/mute/route'
import { GET as listReportsRoute } from '@/app/api/v1/admin/reports/route'
import { POST as hideRoute } from '@/app/api/v1/admin/reports/[kind]/[id]/hide/route'
import { POST as dismissRoute } from '@/app/api/v1/admin/reports/[kind]/[id]/dismiss/route'
import { GET as listClaimsRoute } from '@/app/api/v1/admin/copyright-claims/route'
import { POST as removeClaimRoute } from '@/app/api/v1/admin/copyright-claims/[id]/remove/route'
import { GET as overviewRoute } from '@/app/api/v1/admin/overview/route'
import { PATCH as patchAuthorStory } from '@/app/api/v1/author/stories/[id]/route'
import { POST as createGenreRoute, PUT as reorderGenresRoute } from '@/app/api/v1/admin/genres/route'
import { DELETE as deleteGenreRoute, PATCH as renameGenreRoute } from '@/app/api/v1/admin/genres/[slug]/route'
import { POST as reportChapterRoute } from '@/app/api/v1/stories/[slug]/chapters/[n]/reports/route'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'

// A mod session: the mock cookie login has no mod role, so the viewer itself is faked.
vi.mock('@/server/session', () => ({ getViewer: async () => ({ id: 'u-mai-chi', name: 'Mai Chi', email: 'mai-chi@example.com', avatarUrl: null, role: 'mod', showAdult: false, readerSettings: null }) }))

beforeEach(resetMockState)

const req = (method: string, body?: unknown) => new Request('http://x', { method, body: body === undefined ? undefined : JSON.stringify(body) })
const idCtx = (id: string) => ({ params: Promise.resolve({ id }) })
const itemCtx = (kind: string, id: string) => ({ params: Promise.resolve({ kind, id }) })
const reported = async (kind: 'comment' | 'review') => (await getRepo().queryReports({ page: 1, pageSize: 10 })).rows.find((r) => r.kind === kind)!.id

it('mod xử lý được hàng đợi báo cáo: xem, ẩn kèm khóa, bỏ qua, gỡ khóa', async () => {
  expect((await listReportsRoute(req('GET'))).status).toBe(200)
  const comment = await reported('comment')
  const writer = (await getRepo().findComment(comment))!.user.id
  expect((await hideRoute(req('POST', { mute: true }), itemCtx('comment', comment))).status).toBe(204)
  expect((await dismissRoute(req('POST'), itemCtx('review', await reported('review')))).status).toBe(204)
  expect((await listUsersRoute(new Request('http://x/?q=a'))).status).toBe(200)
  expect((await unmuteRoute(req('DELETE'), idCtx(writer))).status).toBe(204)
  expect(await getRepo().findMutedUntil(writer)).toBeNull()
})
it('mod đóng báo lỗi chương ở hàng đợi, không ẩn được chương', async () => {
  const ctx = { params: Promise.resolve({ slug: 'kiem-tam-van-dao', n: '4' }) }
  expect((await reportChapterRoute(req('POST', { reason: 'typo', note: 'Sai tên' }), ctx)).status).toBe(204)
  expect((await reportChapterRoute(req('POST', { reason: 'typo' }), ctx)).status).toBe(409)
  expect((await reportChapterRoute(req('POST', { reason: 'khong-co' }), ctx)).status).toBe(400)
  expect((await hideRoute(req('POST', { mute: false }), itemCtx('chapter', 'kiem-tam-id:4'))).status).toBe(400)
  expect((await dismissRoute(req('POST'), itemCtx('chapter', 'kiem-tam-id:4'))).status).toBe(204)
  expect((await dismissRoute(req('POST'), itemCtx('chapter', 'kiem-tam-id:4'))).status).toBe(409)
})
it('mod duyệt và từ chối truyện', async () => {
  const id = (n: string) => getRepo().insertStory({ slug: n, title: n, type: 'text', status: 'ongoing', translated: false, description: '', summary: '', genres: ['tien-hiep'], coverKey: null, ownerId: 'u1', author: { id: 'minh-an', name: 'Minh An' }, now: new Date().toISOString(), moderation: 'pending' })
  expect((await listModerationRoute(new Request('http://x/'))).status).toBe(200)
  expect((await approveStoryRoute(req('POST'), idCtx(await id('mod-duyet')))).status).toBe(204)
  expect((await rejectStoryRoute(req('POST', { note: 'Sai thể loại' }), idCtx(await id('mod-tu-choi')))).status).toBe(204)
})
it('mod không được các việc của admin', async () => {
  const forbidden = [
    await patchUser(req('PATCH', { role: 'author' }), idCtx('u-duc-huy')),
    await banRoute(req('PUT'), idCtx('u-duc-huy')),
    await unbanRoute(req('DELETE'), idCtx('u-duc-huy')),
    await listApplicationsRoute(new Request('http://x/')),
    await approveApplicationRoute(req('POST'), idCtx((await getRepo().queryApplications({ status: 'pending', page: 1, pageSize: 1 })).rows[0].id)),
    await listClaimsRoute(new Request('http://x/')),
    await removeClaimRoute(req('POST'), idCtx((await getRepo().queryClaims({ status: 'open', page: 1, pageSize: 1 })).rows[0].id)),
    await deleteStoryRoute(req('DELETE'), idCtx('kiem-tam-id')),
    await mergeRoute(req('POST', { intoId: 'hai-tac-id' }), idCtx('kiem-tam-id')),
    await overviewRoute(),
    await patchAuthorStory(req('PATCH', { adult: true }), idCtx('kiem-tam-id')),
    await createGenreRoute(req('POST', { name: 'Mới Toanh' })),
    await patchStoryFlags(req('PATCH', { editorPick: true }), idCtx('kiem-tam-id')),
    await restoreRoute(req('POST'), idCtx('kiem-tam-id')),
    await reorderGenresRoute(req('PUT', { slugs: [] })),
    await renameGenreRoute(req('PATCH', { name: 'Tên Khác' }), { params: Promise.resolve({ slug: 'tien-hiep' }) }),
    await deleteGenreRoute(req('DELETE'), { params: Promise.resolve({ slug: 'tien-hiep' }) }),
  ]
  expect(forbidden.map((r) => r.status)).toEqual(forbidden.map(() => 403))
})

it('GET báo cáo: mặc định chỉ comment và review như trước, kinds=... mới thêm chương', async () => {
  await getRepo().insertChapterReport({ chapterId: 'kiem-tam-id:2', userId: 'u-kiem-khach', reason: 'typo', note: null, createdAt: new Date().toISOString() }, null)
  const list = async (q: string) => (await listReportsRoute(new Request(`http://x/api/v1/admin/reports?pageSize=50${q}`))).json() as Promise<{ items: { kind: string }[]; total: number }>
  const plain = await list('')
  expect(plain.items.map((r) => r.kind)).not.toContain('chapter')
  expect(plain.total).toBe(plain.items.length)
  const all = await list('&kinds=comment,review,chapter')
  expect(all.items.filter((r) => r.kind === 'chapter')).toHaveLength(1)
  expect(all.total).toBe(plain.total + 1)
  expect((await list('&kinds=chapter')).items.map((r) => r.kind)).toEqual(['chapter'])
  expect((await listReportsRoute(new Request('http://x/api/v1/admin/reports?kinds=chapter,x'))).status).toBe(400)
})
