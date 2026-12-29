import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { countOwnStories, deleteAccount } from '@/server/services/account'
import { addComment } from '@/server/services/comments'
import { setFollow } from '@/server/services/library'

beforeEach(resetMockState)
afterEach(() => { vi.restoreAllMocks() })

const viewerOf = (id: string, email: string, role: Role = 'reader'): Me => ({ id, name: 'x', email, avatarUrl: null, role, showAdult: false, readerSettings: null })
const READER = viewerOf('u-mai-chi', 'mai-chi@example.com')
const AUTHOR = viewerOf('u1', 'minhan@example.com', 'author')
const STORY = 'mua-ha-nam-ay' // u1 does not own it
const find = (id: string) => getRepo().findUser(id)
const story = async (slug = STORY) => (await getRepo().findStoryBySlug(slug))!

it('email sai: 400 ở đúng ô, không xóa gì', async () => {
  const del = vi.spyOn(getRepo(), 'deleteAccount')
  for (const confirmEmail of ['', '   ', 'mai-chi', 'minhan@example.com', 'mai-chi@example.com.vn']) {
    await expect(deleteAccount(READER, { confirmEmail })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR', fields: { confirmEmail: 'Email không khớp với tài khoản' } })
  }
  expect(del).not.toHaveBeenCalled()
  expect(await find(READER.id)).not.toBeNull()
})

it('so email không phân biệt hoa thường, bỏ khoảng trắng hai đầu; gọi lần hai là 401', async () => {
  await deleteAccount(READER, { confirmEmail: '  Mai-Chi@Example.COM ' })
  expect(await find(READER.id)).toBeNull()
  await expect(deleteAccount(READER, { confirmEmail: READER.email })).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })
})

it('tài khoản mất giữa lúc kiểm và lúc xóa: 401, không phải 500', async () => {
  vi.spyOn(getRepo(), 'deleteAccount').mockResolvedValue(false)
  await expect(deleteAccount(READER, { confirmEmail: READER.email })).rejects.toMatchObject({ status: 401 })
})

it('chế độ giả: mã Apple bị bỏ qua, không cần khóa nào', async () => {
  const fetched = vi.spyOn(globalThis, 'fetch')
  vi.stubEnv('MOCK', '1')
  try {
    await deleteAccount(READER, { confirmEmail: READER.email, appleCode: 'ma' })
  } finally {
    vi.unstubAllEnvs()
  }
  expect(fetched).not.toHaveBeenCalled()
})

it('khách: 401', async () => {
  await expect(deleteAccount(null, { confirmEmail: 'a@b.c' })).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })
})

it('admin: 409, kể cả khi phiên còn ghi vai trò cũ', async () => {
  const message = 'Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước.'
  for (const role of ['admin', 'reader'] as const) {
    await expect(deleteAccount(viewerOf('u-thu-ha', 'thu-ha@example.com', role), { confirmEmail: 'thu-ha@example.com' })).rejects.toMatchObject({ status: 409, code: 'CONFLICT', message })
  }
  expect(await find('u-thu-ha')).not.toBeNull()
})

it('kho dữ liệu tự từ chối xóa admin, cùng lỗi 409', async () => {
  await expect(getRepo().deleteAccount('u-thu-ha')).rejects.toMatchObject({ status: 409, code: 'CONFLICT', message: 'Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước.' })
  expect(await find('u-thu-ha')).not.toBeNull()
})

it('điều hành viên tự xóa được', async () => {
  await deleteAccount(viewerOf('u-phuong-linh', 'phuong-linh@example.com', 'mod'), { confirmEmail: 'phuong-linh@example.com' })
  expect(await find('u-phuong-linh')).toBeNull()
})

it('tác giả: số truyện báo trước đúng bằng số truyện mất; truyện người khác còn nguyên', async () => {
  const owned = await getRepo().listStoriesByOwner(AUTHOR.id)
  expect(owned.length).toBeGreaterThan(0)
  expect(await countOwnStories(AUTHOR.id)).toBe(owned.length)
  expect(await countOwnStories(READER.id)).toBe(0)
  const before = (await getRepo().adminCounts()).stories
  await deleteAccount(AUTHOR, { confirmEmail: AUTHOR.email })
  expect((await getRepo().adminCounts()).stories).toBe(before - owned.length)
  for (const s of owned) expect(await getRepo().findStoryById(s.id)).toBeNull()
  expect(await story()).not.toBeNull()
})

it('số đếm của truyện người khác khớp với những gì còn lại', async () => {
  const repo = getRepo()
  const s = await story()
  await setFollow(STORY, READER.id, true)
  await setFollow(STORY, 'u-khac', true)
  const root = await addComment(STORY, READER.id, { body: 'gốc sẽ bị xóa' })
  await addComment(STORY, 'u-khac', { body: 'trả lời mất theo', parentId: root.id })
  const other = await addComment(STORY, 'u-khac', { body: 'gốc của người khác' })
  await addComment(STORY, READER.id, { body: 'trả lời sẽ bị xóa', parentId: other.id })
  await repo.setLike(other.id, READER.id, true)
  await repo.setLike(other.id, 'u1', true)
  await repo.saveReview({ storyId: s.id, user: { id: READER.id, name: 'x', avatarUrl: null }, stars: 1, body: '', now: new Date().toISOString() })
  await repo.saveReview({ storyId: s.id, user: { id: 'u-khac', name: 'x', avatarUrl: null }, stars: 4, body: '', now: new Date().toISOString() })

  await deleteAccount(READER, { confirmEmail: READER.email })

  const after = await story()
  expect(await repo.findComment(root.id)).toBeNull()
  expect((await repo.findComment(other.id))!.likes).toBe(1)
  expect(after.commentCount).toBe(await repo.countComments(s.id, { viewerId: null }))
  const reviews = (await repo.listReviewPage(s.id, { page: 1, pageSize: 50, viewerId: null })).rows
  expect(reviews.map((r) => r.user.id)).not.toContain(READER.id)
  expect(after.ratingCount).toBe(reviews.length)
  expect(after.rating).toBeCloseTo(reviews.reduce((n, r) => n + r.stars, 0) / reviews.length, 10)
  expect(after.followers).toBe(2) // u1 (seed) and u-khac
})
