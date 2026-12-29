import type { AdminReport, Me, ReportKind, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { deleteStory, getAdminOverview } from '@/server/services/admin'
import { listAdminStories, restoreTakenDown } from '@/server/services/admin-stories'
import { updateStory } from '@/server/services/author'
import { addComment } from '@/server/services/comments'
import { listNotifications } from '@/server/services/notifications'
import { dismissReports, hideReported, listReports, reportStory, reportUser } from '@/server/services/reports'

// findStoryRow asks for the session only when the story is not approved.
let session: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => session }))
beforeEach(() => { resetMockState(); session = null })

const viewerOf = (id: string, role: Role = 'reader', showAdult = false): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult, readerSettings: null })
const READER = viewerOf('u-kiem-khach')
const OTHER = viewerOf('u-lam-nhi')
const ADMIN = viewerOf('u-thu-ha', 'admin')
const MOD = viewerOf('u-mai-chi', 'mod')
const OWNER = viewerOf('u1', 'author')
const KIEM_TAM = 'kiem-tam-van-dao' // owned by u1
const BAD = 'u-hoang-long'

const ALL: ReportKind[] = ['comment', 'review', 'chapter', 'story', 'user']
const queue = async (kinds: ReportKind[]): Promise<AdminReport[]> => (await listReports({ kinds, pageSize: 50 })).items

describe('báo cáo truyện', () => {
  it('vào hàng đợi với tên truyện, tác giả, nhãn lý do và ghi chú', async () => {
    await reportStory(KIEM_TAM, READER, { reason: 'rating', note: '  Chương 3 có cảnh nóng ' })
    await new Promise((r) => setTimeout(r, 5))
    await reportStory(KIEM_TAM, OTHER, { reason: 'spam' })
    expect(await queue(['story'])).toEqual([{
      kind: 'story', id: 'kiem-tam-id', body: 'Kiếm Tâm Vấn Đạo', stars: null, user: { id: expect.any(String), name: 'Thanh Phong' }, story: { slug: KIEM_TAM, title: 'Kiếm Tâm Vấn Đạo' },
      reportCount: 2, lastReportedAt: expect.any(String), reasons: ['Spam, quảng cáo', 'Truyện 18+ không gắn nhãn: Chương 3 có cảnh nóng'],
    }])
  })
  it('báo lần hai như lần đầu: không lỗi, không thêm dòng, giữ lý do cũ', async () => {
    await reportStory(KIEM_TAM, READER, { reason: 'illegal' })
    await expect(reportStory(KIEM_TAM, READER, { reason: 'other', note: 'x' })).resolves.toBeUndefined()
    expect(await queue(['story'])).toMatchObject([{ reportCount: 1, reasons: ['Vi phạm pháp luật'] }])
  })
  it('truyện của chính mình bị từ chối', async () => {
    await expect(reportStory(KIEM_TAM, OWNER, { reason: 'spam' })).rejects.toMatchObject({ status: 403, message: 'Bạn không thể báo cáo truyện của chính mình' })
    expect(await queue(['story'])).toEqual([])
  })
  it('truyện không có, hay chưa công khai với người báo, là 404', async () => {
    await expect(reportStory('khong-co', READER, { reason: 'spam' })).rejects.toMatchObject({ status: 404, message: 'Không tìm thấy truyện' })
    await getRepo().updateStory('kiem-tam-id', { moderation: 'pending' })
    session = READER
    await expect(reportStory(KIEM_TAM, READER, { reason: 'spam' })).rejects.toMatchObject({ status: 404 })
    expect(await queue(['story'])).toEqual([])
  })
  it('truyện 18+ chỉ báo được khi đang bật hiện truyện 18+, như trang truyện', async () => {
    await expect(reportStory('dem-trang-sai-gon', READER, { reason: 'illegal' })).rejects.toMatchObject({ status: 403, message: 'Truyện 18+ đang ẩn theo cài đặt của bạn' })
    await reportStory('dem-trang-sai-gon', viewerOf('u-kiem-khach', 'reader', true), { reason: 'illegal' })
    expect(await queue(['story'])).toHaveLength(1)
  })
  it('ghi chú dài hơn 500 ký tự bị từ chối, chỉ có khoảng trắng thì bỏ', async () => {
    await expect(reportStory(KIEM_TAM, READER, { reason: 'spam', note: 'x'.repeat(501) })).rejects.toMatchObject({ status: 400, fields: { note: 'Ghi chú tối đa 500 ký tự' } })
    await reportStory(KIEM_TAM, READER, { reason: 'spam', note: '   ' })
    expect((await queue(['story']))[0].reasons).toEqual(['Spam, quảng cáo'])
  })
  it('tác giả không được báo gì khi truyện bị báo cáo', async () => {
    const before = await listNotifications('u1')
    await reportStory(KIEM_TAM, READER, { reason: 'sexual' })
    expect(await listNotifications('u1')).toEqual(before)
  })
  it('gỡ truyện: chỉ admin, truyện ẩn, báo cáo hết, tác giả chỉ biết truyện bị gỡ; gỡ lại 409', async () => {
    await reportStory(KIEM_TAM, READER, { reason: 'sexual' })
    await expect(hideReported('story', 'kiem-tam-id', false, MOD)).rejects.toMatchObject({ status: 403 })
    expect((await getRepo().findStoryById('kiem-tam-id'))!.moderation).toBe('approved')
    await hideReported('story', 'kiem-tam-id', false, ADMIN)
    expect(await getRepo().findStoryBySlug(KIEM_TAM, null)).toBeNull()
    expect(await getRepo().findStoryById('kiem-tam-id')).toMatchObject({ moderation: 'rejected', moderationNote: 'Gỡ do vi phạm quy định nội dung' })
    expect(await queue(['story'])).toEqual([])
    const [notice] = await listNotifications('u1')
    expect(notice).toMatchObject({ kind: 'system', text: 'Truyện Kiếm Tâm Vấn Đạo đã bị gỡ do vi phạm quy định nội dung.', href: '/tac-gia' })
    await expect(hideReported('story', 'kiem-tam-id', false, ADMIN)).rejects.toMatchObject({ status: 409 })
  })
  it('truyện bị gỡ vì báo cáo như bị gỡ vì bản quyền: chủ sửa không tự mở lại, admin lọc thấy và khôi phục được', async () => {
    await reportStory(KIEM_TAM, READER, { reason: 'sexual' })
    await hideReported('story', 'kiem-tam-id', false, ADMIN)
    await updateStory('kiem-tam-id', OWNER, { title: 'Tên mới' })
    expect(await getRepo().findStoryById('kiem-tam-id')).toMatchObject({ moderation: 'rejected', title: 'Tên mới' })
    expect((await listAdminStories({ status: 'taken-down' })).items.map((s) => s.id)).toEqual(['kiem-tam-id'])
    await restoreTakenDown('kiem-tam-id', ADMIN)
    expect(await getRepo().findStoryById('kiem-tam-id')).toMatchObject({ moderation: 'approved', moderationNote: null })
  })
  it('truyện đã bị từ chối từ trước: chỉ đóng báo cáo, giữ lý do cũ, không báo tác giả lần nữa', async () => {
    await reportStory(KIEM_TAM, READER, { reason: 'sexual' })
    await getRepo().updateStory('kiem-tam-id', { moderation: 'rejected', moderationNote: 'Gỡ do khiếu nại bản quyền' })
    const before = await listNotifications('u1')
    await hideReported('story', 'kiem-tam-id', false, ADMIN)
    expect((await getRepo().findStoryById('kiem-tam-id'))!.moderationNote).toBe('Gỡ do khiếu nại bản quyền')
    expect(await queue(['story'])).toEqual([])
    expect(await listNotifications('u1')).toEqual(before)
  })
})

describe('báo cáo người dùng', () => {
  it('vào hàng đợi, không kèm truyện; báo lần hai không thêm dòng', async () => {
    await reportUser(BAD, READER, { reason: 'impersonate', note: 'Giả làm tác giả' })
    await reportUser(BAD, READER, { reason: 'spam' })
    expect(await queue(['user'])).toEqual([{
      kind: 'user', id: BAD, body: 'Hoàng Long', stars: null, user: { id: BAD, name: 'Hoàng Long' }, story: null,
      reportCount: 1, lastReportedAt: expect.any(String), reasons: ['Giả mạo người khác: Giả làm tác giả'],
    }])
  })
  it('chính mình bị từ chối, người không có là 404, ghi chú quá dài là 400', async () => {
    await expect(reportUser(READER.id, READER, { reason: 'spam' })).rejects.toMatchObject({ status: 403, message: 'Bạn không thể báo cáo chính mình' })
    await expect(reportUser('khong-co', READER, { reason: 'spam' })).rejects.toMatchObject({ status: 404, message: 'Không tìm thấy người dùng' })
    await expect(reportUser(BAD, READER, { reason: 'spam', note: 'x'.repeat(501) })).rejects.toMatchObject({ status: 400 })
    expect(await queue(['user'])).toEqual([])
  })
  it('mod khóa bình luận 7 ngày: người đó không viết được, không nhận thông báo, báo cáo hết; làm lại 409', async () => {
    await reportUser(BAD, READER, { reason: 'harass' })
    const before = await listNotifications(BAD)
    await hideReported('user', BAD, false, MOD)
    const until = Date.parse((await getRepo().findMutedUntil(BAD))!)
    expect(Math.abs(until - Date.now() - 7 * 86_400_000)).toBeLessThan(60_000)
    await expect(addComment(KIEM_TAM, BAD, { body: 'Lại đây' })).rejects.toMatchObject({ status: 403 })
    expect(await getRepo().findMutedUntil(READER.id)).toBeNull()
    expect(await listNotifications(BAD)).toEqual(before)
    expect(await queue(['user'])).toEqual([])
    await expect(hideReported('user', BAD, false, MOD)).rejects.toMatchObject({ status: 409 })
  })
  it('khóa dài hơn đang có thì giữ nguyên', async () => {
    const later = new Date(Date.now() + 30 * 86_400_000).toISOString()
    await reportUser(BAD, READER, { reason: 'harass' })
    expect(await getRepo().hideReported('user', BAD, later)).toBe(true)
    await reportUser(BAD, READER, { reason: 'harass' })
    await hideReported('user', BAD, false, MOD)
    expect(await getRepo().findMutedUntil(BAD)).toBe(later)
  })
})

describe('hàng đợi', () => {
  const reportBoth = async () => { await reportStory(KIEM_TAM, READER, { reason: 'spam' }); await reportUser(BAD, READER, { reason: 'spam' }) }
  it('ai không hỏi loại mới thì không nhận loại mới; tổng quan đếm cả hai', async () => {
    const [plain, pending] = [await listReports(), (await getAdminOverview()).pending]
    await reportBoth()
    expect(await listReports()).toEqual(plain)
    expect((await listReports({ kinds: ['story', 'user'] })).total).toBe(2)
    expect((await listReports({ kinds: ALL })).total).toBe(plain.total + 2)
    expect((await getAdminOverview()).pending).toBe(pending + 2)
  })
  it('bỏ qua: báo cáo hết, truyện và người không đổi; bỏ qua lại 409', async () => {
    await reportBoth()
    for (const [kind, id] of [['story', 'kiem-tam-id'], ['user', BAD]] as const) {
      await dismissReports(kind, id, MOD)
      await expect(dismissReports(kind, id, MOD)).rejects.toMatchObject({ status: 409 })
    }
    expect(await queue(['story', 'user'])).toEqual([])
    expect((await getRepo().findStoryById('kiem-tam-id'))!.moderation).toBe('approved')
    expect(await getRepo().findMutedUntil(BAD)).toBeNull()
  })
  it('chỉ admin và mod; truyện hay người không có là 404', async () => {
    await reportBoth()
    for (const v of [READER, OWNER]) for (const [kind, id] of [['story', 'kiem-tam-id'], ['user', BAD]] as const) {
      await expect(hideReported(kind, id, false, v)).rejects.toMatchObject({ status: 403 })
      await expect(dismissReports(kind, id, v)).rejects.toMatchObject({ status: 403 })
    }
    await expect(hideReported('story', 'khong-co', false, ADMIN)).rejects.toMatchObject({ status: 404, message: 'Không tìm thấy truyện' })
    await expect(dismissReports('user', 'khong-co', ADMIN)).rejects.toMatchObject({ status: 404, message: 'Không tìm thấy người dùng' })
  })
  it('truyện bị xóa khi báo cáo còn mở: dòng của nó mất, hàng đợi vẫn đọc được', async () => {
    await reportBoth()
    await deleteStory('kiem-tam-id', ADMIN)
    expect((await queue(['story', 'user'])).map((r) => r.kind)).toEqual(['user'])
    expect((await listReports({ kinds: ['story', 'user'] })).total).toBe(1)
  })
  it('xóa tài khoản: mất báo cáo về người đó và báo cáo người đó đã gửi', async () => {
    const { pending } = await getAdminOverview()
    await reportUser(BAD, READER, { reason: 'spam' })
    await reportUser(BAD, OTHER, { reason: 'spam' })
    await reportUser(READER.id, viewerOf(BAD), { reason: 'spam' })
    await reportStory(KIEM_TAM, READER, { reason: 'spam' })
    await getRepo().deleteAccount(READER.id)
    expect((await queue(['story', 'user'])).map((r) => [r.kind, r.id, r.reportCount])).toEqual([['user', BAD, 1]])
    expect((await getAdminOverview()).pending).toBe(pending + 1)
    await getRepo().deleteAccount(BAD)
    expect(await queue(['story', 'user'])).toEqual([])
  })
})
