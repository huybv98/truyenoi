import { getRepo } from '@/server/repo'
import type { Me, Role } from '@truyenoi/api/types'
import { getStory, queryStories } from '@/server/services/stories'
import { resetMockState } from '@/server/mock/repo'
import { approveStory, banUser, deleteStory, getAdminOverview, listDuplicates, listModerationStories, listUsers, mergeStory, rejectStory, unbanUser, unmuteUser, updateUser } from '@/server/services/admin'
import { hideReported, reportUser } from '@/server/services/reports'
import { createChapter, createStory, publishChapter } from '@/server/services/author'
import { listNotifications } from '@/server/services/notifications'

beforeEach(resetMockState)

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const ADMIN = viewerOf('u-khac', 'admin')

it('tổng quan', async () => {
  const o = await getAdminOverview()
  expect(o).toMatchObject({ users: 11, stories: 74 })
  expect(o.chapters).toBeGreaterThan(1000)
  expect(o.storage.r2.audioBytes).toBeGreaterThan(0)
})
it('tìm người dùng không dấu và lọc vai trò', async () => {
  expect((await listUsers({ q: 'thu ha' })).items.map(u => u.name)).toEqual(['Thu Hà'])
  expect((await listUsers({ role: 'admin' })).items.every(u => u.role === 'admin')).toBe(true)
})
it('khóa bình luận: hiện trong danh sách người dùng, gỡ khóa thì hết, khóa hết hạn không hiện', async () => {
  const row = async () => (await listUsers({ q: 'hoang long' })).items[0]
  expect((await row()).mutedUntil).toBeNull()
  const c = (await getRepo().queryReports({ page: 1, pageSize: 10 })).rows.find((r) => r.kind === 'comment')!
  await hideReported('comment', c.id, true, ADMIN)
  const muted = await row()
  expect(muted.id).toBe(c.user.id)
  expect(Date.parse(muted.mutedUntil!)).toBeGreaterThan(Date.now())
  await expect(unmuteUser(c.user.id, viewerOf('u-kiem-khach', 'reader'))).rejects.toMatchObject({ status: 403 })
  await expect(unmuteUser('khong-co', ADMIN)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  await unmuteUser(c.user.id, ADMIN)
  expect((await row()).mutedUntil).toBeNull()
  expect(await getRepo().findMutedUntil(c.user.id)).toBeNull()
  // A mute that already ran out is not a mute: the column stays empty.
  await getRepo().hideReported('review', (await getRepo().queryReports({ page: 1, pageSize: 10 })).rows.find((r) => r.kind === 'review')!.id, '2020-01-01T00:00:00.000Z')
  expect((await listUsers({})).items.every((u) => u.mutedUntil === null)).toBe(true)
})
it('khóa tài khoản: hiện từ lúc nào, khóa lại giữ mốc cũ, báo cáo về người đó đóng; mở khóa hai lần đều được', async () => {
  const row = async () => (await listUsers({ q: 'hoang long' })).items[0]
  const { id, bannedAt } = await row()
  expect(bannedAt).toBeNull()
  const reports = async () => (await getRepo().queryReports({ page: 1, pageSize: 50, kinds: ['user'] })).rows.map((r) => r.id)
  await reportUser(id, viewerOf('u-thu-ha', 'reader'), { reason: 'spam' })
  await reportUser('u-duc-huy', viewerOf('u-thu-ha', 'reader'), { reason: 'spam' })
  await banUser(id, ADMIN)
  const since = (await row()).bannedAt!
  expect(Math.abs(Date.parse(since) - Date.now())).toBeLessThan(5000)
  expect(await getRepo().findUser(id)).toMatchObject({ bannedAt: since })
  expect(await reports()).toEqual(['u-duc-huy'])
  await new Promise((resolve) => setTimeout(resolve, 5))
  await banUser(id, ADMIN)
  expect((await row()).bannedAt).toBe(since)
  for (let i = 0; i < 2; i++) {
    await unbanUser(id, ADMIN)
    expect((await row()).bannedAt).toBeNull()
  }
})
it('khóa tài khoản: chỉ admin, không khóa chính mình hay admin khác, người không có là 404', async () => {
  const target = 'u-duc-huy'
  for (const act of [banUser, unbanUser]) {
    await expect(act(target, null)).rejects.toMatchObject({ status: 401 })
    for (const role of ['reader', 'author', 'mod'] as const) await expect(act(target, viewerOf('u-mai-chi', role))).rejects.toMatchObject({ status: 403 })
    await expect(act('khong-co', ADMIN)).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
  }
  await expect(banUser(ADMIN.id, ADMIN)).rejects.toMatchObject({ status: 403 })
  expect((await getRepo().findUser(ADMIN.id))!.bannedAt).toBeNull()
  // Stored as an admin: the role is looked at where the ban is written.
  await updateUser(target, { role: 'admin' }, ADMIN)
  await expect(banUser(target, ADMIN)).rejects.toMatchObject({ status: 409, message: 'Hãy hạ vai trò quản trị viên trước khi khóa' })
  expect((await getRepo().findUser(target))!.bannedAt).toBeNull()
  // Someone who was made an admin while banned can still be let back in.
  await updateUser(target, { role: 'reader' }, ADMIN)
  await banUser(target, ADMIN)
  await updateUser(target, { role: 'admin' }, ADMIN)
  await unbanUser(target, ADMIN)
  expect((await getRepo().findUser(target))!.bannedAt).toBeNull()
})
it('đổi vai trò và hạn mức', async () => {
  expect(await updateUser('u1', { role: 'admin', audioQuotaBytes: 5 }, ADMIN)).toMatchObject({ role: 'admin', audioQuotaBytes: 5, imageQuotaBytes: null })
  await expect(updateUser('khong-co', {}, ADMIN)).rejects.toMatchObject({ code: 'NOT_FOUND' })
})
it('truyện trùng tên cùng loại bị gom', async () => {
  const d = await listDuplicates()
  expect(d).toHaveLength(1)
  expect(d[0].duplicateOf.slug).toBe('mua-ha-nam-ay')
  expect(d[0].story.title).toBe('Mùa Hạ Năm Ấy')
  expect(d[0].story.slug).not.toBe('mua-ha-nam-ay')
  expect(d[0].uploader).toBe(d[0].story.author.name)
})

it('sửa đối tượng người dùng trả về không đổi dữ liệu', async () => {
  const u = await updateUser('u1', { audioQuotaBytes: 7 }, ADMIN)
  u.audioQuotaBytes = 99
  expect((await listUsers({ q: 'minh an' })).items[0].audioQuotaBytes).toBe(7)
})

it('không đổi vai trò của chính mình, đổi hạn mức thì được', async () => {
  const me = viewerOf('u1', 'admin')
  await expect(updateUser('u1', { role: 'reader' }, me)).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 })
  expect(await updateUser('u1', { audioQuotaBytes: 3 }, me)).toMatchObject({ audioQuotaBytes: 3, role: 'author' })
})

it('gộp và xóa truyện chỉ dành cho admin theo vai trò trong phiên', async () => {
  const [a, b] = (await queryStories({ pageSize: 2 })).items
  // u1 is stored as author and u-khac as author too: only the session role decides.
  await expect(mergeStory(a.id, b.id, viewerOf('u1', 'author'))).rejects.toMatchObject({ status: 403 })
  await expect(deleteStory(a.id, viewerOf('u-thu-ha', 'reader'))).rejects.toMatchObject({ status: 403 })
  await expect(deleteStory(a.id, null)).rejects.toMatchObject({ status: 401 })
  await expect(mergeStory(a.id, a.id, ADMIN)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  await mergeStory(a.id, b.id, ADMIN)
  expect(await getStory(a.slug, null)).toBeNull()
  await deleteStory(b.id, viewerOf('u1', 'admin'))
  expect(await getStory(b.slug, null)).toBeNull()
  await expect(deleteStory(b.id, ADMIN)).rejects.toMatchObject({ code: 'NOT_FOUND' })
})

it('gộp truyện cộng lượt đọc theo ngày của truyện nguồn vào truyện đích', async () => {
  const month = async (q: string) => (await queryStories({ q, sort: 'views', period: 'month' })).items[0]
  // Both have reads on every one of the last 30 days, so same-day rows must add up, not collide.
  const [a, b] = [await month('Kiếm Tâm Vấn Đạo'), await month('Long Vương Thức Tỉnh')]
  await mergeStory(a.id, b.id, ADMIN)
  expect((await month('Long Vương Thức Tỉnh')).periodViews).toBe(a.periodViews! + b.periodViews!)
})

it('xóa truyện dọn theo dõi, tiến độ và báo cáo mồ côi', async () => {
  const repo = getRepo()
  const s = (await repo.findStoryBySlug('kiem-tam-van-dao'))!
  const cmt = (await repo.listCommentPage(s.id, { sort: 'new', viewerId: null, page: 1, pageSize: 1 })).roots[0]
  await repo.insertReport({ commentId: cmt.id, userId: 'u1', reason: 'x', createdAt: '2026-12-10T00:00:00Z' })
  expect(await repo.isFollowing('u1', s.id)).toBe(true)
  expect(await repo.getProgress('u1', s.id)).not.toBeNull()
  await deleteStory(s.id, ADMIN)
  expect(await repo.isFollowing('u1', s.id)).toBe(false)
  expect(await repo.getProgress('u1', s.id)).toBeNull()
  expect((await repo.listProgress('u1')).some((p) => p.storyId === s.id)).toBe(false)
  expect(await repo.listFollowing('u1')).not.toContain(s.id)
})

describe('duyệt truyện', () => {
  const AUTHOR = viewerOf('u1', 'author')
  async function newStory(title: string) {
    const s = await createStory(AUTHOR, { title, type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'mô tả', coverKey: null })
    await publishChapter((await createChapter(s.id, AUTHOR, { n: 1, title: 'Một', paragraphs: ['a'] })).id, AUTHOR)
    return s
  }
  const pendingIds = async () => (await listModerationStories()).items.map((s) => s.id)

  it('danh sách chờ duyệt cũ trước, chỉ có truyện chờ', async () => {
    expect(await pendingIds()).toEqual([])
    const a = await newStory('Zyx Một'), b = await newStory('Zyx Hai')
    const list = await listModerationStories()
    expect(list.items.map((s) => s.id)).toEqual([a.id, b.id])
    expect(list.items[0]).toMatchObject({ moderation: 'pending', moderationNote: null, chapterCount: 1, title: 'Zyx Một' })
    expect((await listModerationStories({ moderation: 'approved', pageSize: 5 })).total).toBe(74)
  })
  it('duyệt: truyện lên danh sách công khai, chủ nhận thông báo, duyệt lại là 409', async () => {
    const s = await newStory('Zyx Duyệt')
    await approveStory(s.id, ADMIN)
    expect((await queryStories({ q: 'zyx duyet' })).total).toBe(1)
    expect(await pendingIds()).toEqual([])
    expect((await listNotifications('u1'))[0]).toMatchObject({ kind: 'system', text: 'Truyện Zyx Duyệt đã được duyệt và hiện công khai.', href: `/truyen/${s.slug}`, read: false })
    await expect(approveStory(s.id, ADMIN)).rejects.toMatchObject({ status: 409, code: 'CONFLICT' })
    await expect(rejectStory(s.id, 'x', ADMIN)).rejects.toMatchObject({ status: 409 })
  })
  it('từ chối: bắt buộc lý do, lý do tới tác giả, truyện vẫn ẩn', async () => {
    const s = await newStory('Zyx Từ Chối')
    await expect(rejectStory(s.id, '   ', ADMIN)).rejects.toMatchObject({ status: 400, fields: { note: 'Nhập lý do từ chối' } })
    await expect(rejectStory(s.id, 'x'.repeat(501), ADMIN)).rejects.toMatchObject({ status: 400, fields: { note: 'Lý do tối đa 500 ký tự' } })
    await rejectStory(s.id, '  Trùng truyện khác  ', ADMIN)
    expect((await listModerationStories({ moderation: 'rejected' })).items[0]).toMatchObject({ id: s.id, moderationNote: 'Trùng truyện khác' })
    expect((await queryStories({ q: 'zyx tu choi' })).total).toBe(0)
    expect((await listNotifications('u1'))[0]).toMatchObject({ kind: 'system', text: 'Truyện Zyx Từ Chối bị từ chối: Trùng truyện khác', href: '/tac-gia' })
  })
  it('chỉ admin hoặc mod; truyện không có là 404', async () => {
    const s = await newStory('Zyx Quyền')
    await expect(approveStory(s.id, AUTHOR)).rejects.toMatchObject({ status: 403 })
    await expect(rejectStory(s.id, 'x', viewerOf('u-kiem-khach', 'reader'))).rejects.toMatchObject({ status: 403 })
    await expect(approveStory(s.id, null)).rejects.toMatchObject({ status: 401 })
    await expect(approveStory('khong-co', ADMIN)).rejects.toMatchObject({ status: 404 })
  })
})
it('tổng quan: chờ xử lý gộp đơn tác giả, truyện chờ duyệt, nội dung bị báo cáo và khiếu nại mở', async () => {
  // Seed: one pending application, Hoàng Long's comment and Đức Huy's review reported, one open claim.
  expect((await getAdminOverview()).pending).toBe(4)
  await createStory(viewerOf('u1', 'author'), { title: 'Zyx Chờ', type: 'text', translated: false, genres: ['kinh-di'], status: 'ongoing', description: 'mô tả', coverKey: null })
  expect((await getAdminOverview()).pending).toBe(5)
})
it('mod duyệt được truyện nhưng không xóa, gộp được truyện', async () => {
  const MOD = viewerOf('u-mai-chi', 'mod')
  const s = await createStory(viewerOf('u1', 'author'), { title: 'Truyện Cho Mod', type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'x', coverKey: null })
  await approveStory(s.id, MOD)
  expect((await getRepo().findStoryById(s.id))!.moderation).toBe('approved')
  await expect(deleteStory(s.id, MOD)).rejects.toMatchObject({ status: 403 })
  await expect(mergeStory(s.id, 'kiem-tam-id', MOD)).rejects.toMatchObject({ status: 403 })
  await expect(approveStory(s.id, viewerOf('u-kiem-khach', 'reader'))).rejects.toMatchObject({ status: 403 })
})
