import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { dismissClaim, listClaims, removeClaimedStory, submitClaim } from '@/server/services/claims'
import { listNotifications } from '@/server/services/notifications'

beforeEach(resetMockState)

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const READER = viewerOf('u-kiem-khach', 'reader')
const ADMIN = viewerOf('u-thu-ha', 'admin')
// Owned by u1 (Minh An); the seed has one open claim, on Mùa Hạ Năm Ấy.
const SLUG = 'kiem-tam-van-dao'
const input = { name: 'Trần Văn Bản', email: 'ban@example.com', description: 'Tôi là tác giả gốc của truyện này.', evidenceUrl: 'https://example.com/goc', confirm: true }

it('gửi khiếu nại: cần đăng nhập, lỗi theo trường, truyện không có là 404, gửi được là đơn mở', async () => {
  await expect(submitClaim(SLUG, null, input)).rejects.toMatchObject({ status: 401 })
  await expect(submitClaim(SLUG, READER, { ...input, email: 'x', confirm: false })).rejects.toMatchObject({
    status: 400, fields: { email: 'Nhập email liên hệ hợp lệ', confirm: 'Cần xác nhận bạn là chủ sở hữu hoặc được ủy quyền' },
  })
  await expect(submitClaim('khong-co', READER, input)).rejects.toMatchObject({ status: 404 })
  const c = await submitClaim(SLUG, READER, { ...input, name: '  Trần Văn Bản ', evidenceUrl: '' })
  expect(c).toMatchObject({ status: 'open' })
  const list = await listClaims()
  expect(list.items.map((x) => [x.story.slug, x.name])).toEqual([['mua-ha-nam-ay', 'Nguyễn Đức Huy'], [SLUG, 'Trần Văn Bản']])
  expect(list.items[1]).toMatchObject({ id: c.id, userId: 'u-kiem-khach', email: 'ban@example.com', evidenceUrl: null, status: 'open', decidedAt: null, story: { id: 'kiem-tam-id', title: 'Kiếm Tâm Vấn Đạo' } })
})

it('gỡ truyện: truyện ẩn như bị từ chối, khiếu nại mở khác của truyện đóng theo, chủ có thông báo; gỡ lại 409', async () => {
  const a = await submitClaim(SLUG, READER, input)
  const b = await submitClaim(SLUG, viewerOf('u-lam-nhi', 'reader'), input)
  await removeClaimedStory(a.id, ADMIN)
  expect(await getRepo().findStoryBySlug(SLUG, null)).toBeNull()
  const s = (await getRepo().findStoryById('kiem-tam-id'))!
  expect([s.moderation, s.moderationNote]).toEqual(['rejected', 'Gỡ do khiếu nại bản quyền'])
  expect((await listClaims()).items.map((x) => x.story.slug)).toEqual(['mua-ha-nam-ay'])
  const removed = (await listClaims({ status: 'removed' })).items
  expect(removed.map((x) => x.id).sort()).toEqual([a.id, b.id].sort())
  expect(removed.every((x) => x.decidedAt !== null)).toBe(true)
  expect((await listNotifications('u1'))[0]).toMatchObject({ kind: 'system', text: 'Truyện Kiếm Tâm Vấn Đạo đã bị gỡ do khiếu nại bản quyền.', href: '/tac-gia', read: false })
  await expect(removeClaimedStory(a.id, ADMIN)).rejects.toMatchObject({ status: 409, message: 'Khiếu nại này đã được xử lý' })
  await expect(dismissClaim(b.id, ADMIN)).rejects.toMatchObject({ status: 409 })
})

it('bác bỏ: truyện còn; chỉ admin; khiếu nại không có là 404', async () => {
  const [seeded] = (await listClaims()).items
  for (const role of ['reader', 'author'] as const) {
    await expect(dismissClaim(seeded.id, viewerOf('u1', role))).rejects.toMatchObject({ status: 403 })
    await expect(removeClaimedStory(seeded.id, viewerOf('u1', role))).rejects.toMatchObject({ status: 403 })
  }
  await expect(dismissClaim(seeded.id, null)).rejects.toMatchObject({ status: 401 })
  await expect(removeClaimedStory('khong-co', ADMIN)).rejects.toMatchObject({ status: 404 })
  await dismissClaim(seeded.id, ADMIN)
  expect((await getRepo().findStoryBySlug('mua-ha-nam-ay', null))?.moderation).toBe('approved')
  expect((await listClaims()).total).toBe(0)
  expect((await listClaims({ status: 'dismissed' })).items).toMatchObject([{ id: seeded.id, status: 'dismissed' }])
})
