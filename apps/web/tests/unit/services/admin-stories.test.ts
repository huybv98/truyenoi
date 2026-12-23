import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { listAdminStories, restoreTakenDown, setStoryFlags } from '@/server/services/admin-stories'
import { createStory } from '@/server/services/author'
import { removeClaimedStory, submitClaim, TAKEDOWN_NOTE } from '@/server/services/claims'
import { listNotifications } from '@/server/services/notifications'
import { queryStories } from '@/server/services/stories'

beforeEach(resetMockState)

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const ADMIN = viewerOf('u-thu-ha', 'admin')
const READER = viewerOf('u-kiem-khach', 'reader')

async function takeDown(slug: string) {
  await submitClaim(slug, READER, { name: 'Chủ Bản Quyền', email: 'ban@example.com', description: 'Tôi là tác giả gốc của truyện này.', evidenceUrl: '', confirm: true })
  const c = (await getRepo().queryClaims({ status: 'open', page: 1, pageSize: 50 })).rows.find((x) => x.story.slug === slug)!
  await removeClaimedStory(c.id, ADMIN)
  return (await getRepo().findStoryBySlug(slug))!
}

it('mọi truyện, mới tạo trước, 30 dòng mỗi trang; tìm theo tên hoặc tác giả không dấu', async () => {
  const p1 = await listAdminStories({})
  expect(p1.pageSize).toBe(30)
  expect(p1.total).toBe((await getRepo().adminCounts()).stories)
  const created = p1.items.map((s) => Date.parse(s.createdAt))
  expect(created).toEqual([...created].sort((a, b) => b - a))
  expect((await listAdminStories({ page: 3 })).items.length).toBe(p1.total - 60)
  expect((await listAdminStories({ q: 'kiem tam' })).items.map((s) => s.slug)).toContain('kiem-tam-van-dao')
  expect((await listAdminStories({ q: 'thanh phong' })).items.every((s) => s.author.name === 'Thanh Phong')).toBe(true)
})
it('lọc trạng thái duyệt (kể cả bị gỡ) và 18+', async () => {
  const pending = await createStory(viewerOf('u1', 'author'), { title: 'Zyx Chờ', type: 'text', translated: false, genres: ['tien-hiep'], status: 'ongoing', description: 'x', coverKey: null })
  expect((await listAdminStories({ status: 'pending' })).items.map((s) => s.id)).toContain(pending.id)
  expect((await listAdminStories({ status: 'approved' })).items.every((s) => s.moderation === 'approved')).toBe(true)
  await takeDown('mua-ha-nam-ay')
  const gone = await listAdminStories({ status: 'taken-down' })
  expect(gone.items.map((s) => s.slug)).toEqual(['mua-ha-nam-ay'])
  expect((await listAdminStories({ status: 'rejected' })).items.map((s) => s.slug)).toContain('mua-ha-nam-ay')
  const adult = await listAdminStories({ adult: true })
  expect(adult.total).toBeGreaterThan(0)
  expect(adult.items.every((s) => s.adult)).toBe(true)
  expect((await listAdminStories({ adult: false })).items.every((s) => !s.adult)).toBe(true)
})
it('BTV đề cử bật tắt, danh sách đề cử công khai theo', async () => {
  const picks = async () => (await queryStories({ editorPick: true, pageSize: 50 })).items.map((s) => s.slug)
  expect(await picks()).not.toContain('hai-tac-bien-suong')
  expect(await setStoryFlags('hai-tac-id', { editorPick: true }, ADMIN)).toMatchObject({ editorPick: true })
  expect(await picks()).toContain('hai-tac-bien-suong')
  await setStoryFlags('hai-tac-id', { editorPick: false }, ADMIN)
  expect(await picks()).not.toContain('hai-tac-bien-suong')
  await expect(setStoryFlags('hai-tac-id', { editorPick: true }, viewerOf('u-mai-chi', 'mod'))).rejects.toMatchObject({ status: 403 })
  await expect(setStoryFlags('khong-co', { editorPick: true }, ADMIN)).rejects.toMatchObject({ code: 'NOT_FOUND' })
})
it('khôi phục truyện bị gỡ: duyệt lại, xóa ghi chú, chủ có thông báo; truyện không bị gỡ là 409', async () => {
  await takeDown('kiem-tam-van-dao')
  // What a stranger sees (no session).
  expect(await getRepo().findStoryBySlug('kiem-tam-van-dao', null)).toBeNull()
  // Notices are listed newest first; in one millisecond the two would tie.
  await new Promise((r) => setTimeout(r, 5))
  await restoreTakenDown('kiem-tam-id', ADMIN)
  expect(await getRepo().findStoryById('kiem-tam-id')).toMatchObject({ moderation: 'approved', moderationNote: null })
  expect(await getRepo().findStoryBySlug('kiem-tam-van-dao', null)).not.toBeNull()
  expect((await listNotifications('u1'))[0]).toMatchObject({ kind: 'system', text: 'Truyện Kiếm Tâm Vấn Đạo đã được khôi phục và hiện công khai trở lại.', href: '/truyen/kiem-tam-van-dao' })
  await expect(restoreTakenDown('kiem-tam-id', ADMIN)).rejects.toMatchObject({ status: 409, message: 'Truyện không ở trạng thái bị gỡ' })
  // An ordinary rejection is fixed by its author, not restored here.
  await getRepo().updateStory('hai-tac-id', { moderation: 'rejected', moderationNote: 'Sai thể loại' })
  await expect(restoreTakenDown('hai-tac-id', ADMIN)).rejects.toMatchObject({ status: 409 })
  await expect(restoreTakenDown('khong-co', ADMIN)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  await getRepo().updateStory('hai-tac-id', { moderation: 'rejected', moderationNote: TAKEDOWN_NOTE })
  await expect(restoreTakenDown('hai-tac-id', viewerOf('u-mai-chi', 'mod'))).rejects.toMatchObject({ status: 403 })
})
