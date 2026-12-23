import { db } from '@/server/db/client'
import { user } from '@/server/db/schema'
import { resetMockState } from '@/server/mock/repo'
import { st } from '@/server/mock/state'
import { getRepo, isMockMode } from '@/server/repo'
import { listBlocked, setBlocked } from '@/server/services/blocks'
import { getChapter } from '@/server/services/chapters'
import { addComment, countChapterComments, countVisibleComments, listComments, reportComment } from '@/server/services/comments'
import { getHomeFeed } from '@/server/services/home'
import { pageNotifications } from '@/server/services/notifications'
import { listReports } from '@/server/services/reports'
import { listReviews, saveReview } from '@/server/services/reviews'
import { getStory } from '@/server/services/stories'

beforeEach(resetMockState)
afterEach(() => { vi.restoreAllMocks() })

const ME = 'u-mai-chi' // blocks BAD; nobody has blocked anyone in the seed
const BAD = 'u-kiem-khach'
const OTHER = 'u-lam-nhi'
const STORY = 'mua-ha-nam-ay'
const STORY_ID = 'mua-ha-id'
const EMPTY = 'dem-trang-sai-gon' // no seeded comment
const now = () => new Date().toISOString()

const ids = async (viewerId: string | null, slug = STORY) =>
  (await listComments(slug, { viewerId }))!.items.flatMap((c) => [c.id, ...c.replies.map((r) => r.id)])
const reviewers = async (viewerId: string | null) => (await listReviews(STORY, { viewerId, pageSize: 50 }))!.items.map((r) => r.user.id)
const recent = async (viewerId: string | null) => (await getHomeFeed(viewerId)).recentComments
const read = (userId: string) => getRepo().setProgress(userId, STORY_ID, { read: 1, readOffset: null, readPage: null, listen: null, listenPositionSec: null, lastReadAt: now() })

async function addUsers(userIds: string[]) {
  if (isMockMode()) st().users.push(...userIds.map((id) => ({ id, name: id, email: `${id}@example.com`, role: 'reader' as const, imageQuotaBytes: null, audioQuotaBytes: null })))
  else await db().insert(user).values(userIds.map((id) => ({ id, name: id, email: `${id}@example.com` })))
}

// BAD writes a root (OTHER replies to it), a reply under OTHER's root, and a review.
async function scene() {
  const badRoot = await addComment(STORY, BAD, { body: 'gốc của người bị chặn', chapterN: 2 })
  const underBad = await addComment(STORY, OTHER, { body: 'trả lời dưới người bị chặn', parentId: badRoot.id })
  const root = await addComment(STORY, OTHER, { body: 'gốc của người khác', chapterN: 2 })
  const badReply = await addComment(STORY, BAD, { body: 'trả lời của người bị chặn', parentId: root.id })
  const okReply = await addComment(STORY, OTHER, { body: 'trả lời của người khác', parentId: root.id })
  for (const id of [BAD, OTHER]) { await read(id); await saveReview(STORY, id, { stars: 1, body: `nhận xét của ${id}` }) }
  return { badRoot: badRoot.id, underBad: underBad.id, root: root.id, badReply: badReply.id, okReply: okReply.id }
}

it('chặn: bình luận gốc, trả lời, đánh giá, bình luận mới ở trang chủ của người đó ẩn với người chặn', async () => {
  const c = await scene()
  await setBlocked(ME, BAD, true)
  const seen = await ids(ME)
  expect(seen).toEqual(expect.arrayContaining([c.root, c.okReply]))
  for (const gone of [c.badRoot, c.underBad, c.badReply]) expect(seen).not.toContain(gone)
  expect(await reviewers(ME)).toContain(OTHER)
  expect(await reviewers(ME)).not.toContain(BAD)
  const feed = await recent(ME)
  expect(feed).toHaveLength(10) // filtered in the query, so the list is still full
  expect(feed[0].id).toBe(c.root)
  expect(feed.some((x) => x.userName === 'Kiếm Khách')).toBe(false)
})

it('người bị chặn trả lời bình luận người khác: chỉ trả lời đó ẩn', async () => {
  const c = await scene()
  await setBlocked(ME, BAD, true)
  const root = (await listComments(STORY, { viewerId: ME }))!.items.find((x) => x.id === c.root)!
  expect(root.replies.map((r) => r.id)).toEqual([c.okReply])
})

it('người khác và khách vẫn thấy đủ', async () => {
  const c = await scene()
  const before = [await ids(OTHER), await ids(null), await reviewers(OTHER), await reviewers(null), await recent(OTHER), await recent(null)]
  await setBlocked(ME, BAD, true)
  expect([await ids(OTHER), await ids(null), await reviewers(OTHER), await reviewers(null), await recent(OTHER), await recent(null)]).toEqual(before)
  expect(before[1]).toEqual(expect.arrayContaining(Object.values(c)))
  // One way only, and nothing the blocked person reads changes.
  const mine = await addComment(STORY, ME, { body: 'của người chặn' })
  expect(await ids(BAD)).toEqual(expect.arrayContaining([...Object.values(c), mine.id]))
  expect(await listBlocked(BAD)).toEqual([])
})

it('25 bình luận, 10 của người bị chặn: total 15, trang 1 đủ 15, hasMore false', async () => {
  expect((await listComments(EMPTY))!.total).toBe(0)
  const storyId = (await getStory(EMPTY, null))!.id
  const at = Date.parse('2026-12-13T00:00:00Z')
  // The blocked person's are the newest: filtering after paging would leave a short page 1.
  for (let i = 0; i < 25; i++) {
    const id = i < 15 ? OTHER : BAD
    await getRepo().insertComment({ storyId, parentId: null, user: { id, name: id, avatarUrl: null }, body: `số ${i}`, chapterN: null, createdAt: new Date(at + i * 1000).toISOString() })
  }
  await setBlocked(ME, BAD, true)
  const page = (await listComments(EMPTY, { viewerId: ME }))!
  expect([page.pageSize, page.total, page.items.length, page.hasMore]).toEqual([20, 15, 15, false])
  expect((await listComments(EMPTY, { viewerId: ME, page: 2 }))!.items).toEqual([])
  const all = (await listComments(EMPTY))!
  expect([all.total, all.items.length, all.hasMore]).toEqual([25, 20, true])
})

it('đánh giá: lọc trước khi phân trang, total khớp danh sách', async () => {
  await scene()
  const before = (await listReviews(STORY, { viewerId: ME }))!.total
  await setBlocked(ME, BAD, true)
  const page = (await listReviews(STORY, { viewerId: ME, pageSize: 1 }))!
  expect(page.total).toBe(before - 1)
  expect(page.items).toHaveLength(1)
  expect((await listReviews(STORY, { viewerId: ME, pageSize: 50 }))!.items).toHaveLength(before - 1)
})

it('commentCount, rating, ratingCount của truyện không đổi', async () => {
  await scene()
  const numbers = async (v: string | null) => { const s = (await getStory(STORY, v))!; return [s.commentCount, s.rating, s.ratingCount] }
  const before = await numbers(null)
  await setBlocked(ME, BAD, true)
  expect(await numbers(ME)).toEqual(before)
  expect(await numbers(null)).toEqual(before)
})

it('số bình luận cạnh danh sách khớp với danh sách của người chặn', async () => {
  await scene()
  const story = (await getStory(STORY, null))!
  const counts = async (v: string | null) => [await countChapterComments(STORY_ID, 2, v), (await getChapter(STORY, 2, v))!.commentCount, v ? await countVisibleComments(story, v) : story.commentCount]
  const before = await counts(ME)
  expect(await counts(null)).toEqual(before)
  await setBlocked(ME, BAD, true)
  // Gone: the blocked root, the reply under it, and the blocked reply under someone else's root.
  expect(await counts(ME)).toEqual(before.map((n) => n - 3))
  expect(await counts(null)).toEqual(before)
  const shown = (await listComments(STORY, { chapter: 2, viewerId: ME }))!.items.reduce((n, c) => n + 1 + c.replies.length, 0)
  expect((await counts(ME))[0]).toBe(shown)
})

it('người bị chặn trả lời: người chặn không có thông báo mới', async () => {
  const mine = await addComment(STORY, ME, { body: 'gốc của người chặn' })
  const total = async () => (await pageNotifications(ME)).total
  const before = await total()
  await setBlocked(ME, BAD, true)
  await expect(addComment(STORY, BAD, { body: 'trả lời', parentId: mine.id })).resolves.toMatchObject({ body: 'trả lời' })
  expect(await total()).toBe(before)
  await addComment(STORY, OTHER, { body: 'trả lời khác', parentId: mine.id })
  expect(await total()).toBe(before + 1)
  // The other direction still notifies.
  const theirs = await addComment(STORY, BAD, { body: 'gốc' })
  const theirTotal = (await pageNotifications(BAD)).total
  await addComment(STORY, ME, { body: 'trả lời của người chặn', parentId: theirs.id })
  expect((await pageNotifications(BAD)).total).toBe(theirTotal + 1)
})

it('bỏ chặn: hiện lại', async () => {
  const c = await scene()
  const before = [await ids(ME), await reviewers(ME), await recent(ME)]
  await setBlocked(ME, BAD, true)
  expect(await ids(ME)).not.toContain(c.badRoot)
  await setBlocked(ME, BAD, false)
  expect([await ids(ME), await reviewers(ME), await recent(ME)]).toEqual(before)
  await expect(setBlocked(ME, BAD, false)).resolves.toBeUndefined()
  expect(await listBlocked(ME)).toEqual([])
})

it('danh sách đã chặn: mới trước, tên và ảnh hiện tại, chặn lại giữ thời điểm cũ', async () => {
  const at = (s: number) => new Date(Date.parse('2026-12-13T00:00:00Z') + s * 1000).toISOString()
  const repo = getRepo()
  await repo.setBlocked(ME, BAD, true, at(0))
  await repo.setBlocked(ME, OTHER, true, at(1))
  await repo.setBlocked(ME, BAD, true, at(2))
  await repo.updateProfile(BAD, { name: 'Tên Mới' })
  expect(await listBlocked(ME)).toEqual([
    { id: OTHER, name: 'Lam Nhi', avatarUrl: null, blockedAt: at(1) },
    { id: BAD, name: 'Tên Mới', avatarUrl: null, blockedAt: at(0) },
  ])
  expect([await repo.isBlocked(BAD, ME), await repo.isBlocked(ME, BAD), await repo.isBlocked(OTHER, BAD)]).toEqual([true, false, false])
})

it('người kiểm duyệt đã chặn vẫn thấy báo cáo của người đó', async () => {
  const mod = (await getRepo().queryUsers({ role: 'mod', page: 1, pageSize: 1 })).rows[0].id
  const c = await addComment(STORY, BAD, { body: 'bị báo cáo' })
  await reportComment(c.id, OTHER, 'Spam')
  await setBlocked(mod, BAD, true)
  expect((await listReports()).items.some((r) => r.id === c.id)).toBe(true)
})

it('tự chặn mình: 400; người không tồn tại: 404; khách: 401; người thứ 501: 409', async () => {
  await expect(setBlocked(ME, ME, true)).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'Bạn không thể tự chặn mình' })
  await expect(setBlocked(ME, 'khong-co', true)).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'Không tìm thấy người dùng' })
  await expect(setBlocked(null, BAD, true)).rejects.toMatchObject({ status: 401 })
  await expect(listBlocked(null)).rejects.toMatchObject({ status: 401 })

  const many = Array.from({ length: 500 }, (_, i) => `chan-${i}`)
  await addUsers(many)
  for (const id of many) await getRepo().setBlocked(ME, id, true, now())
  await expect(setBlocked(ME, BAD, true)).rejects.toMatchObject({ status: 409, code: 'CONFLICT', message: 'Bạn đã chặn tối đa 500 người' })
  await expect(setBlocked(ME, many[0], true)).resolves.toBeUndefined() // already blocked: still fine at the cap
  expect(await listBlocked(ME)).toHaveLength(500)
  await expect(setBlocked(OTHER, BAD, true)).resolves.toBeUndefined() // the cap is per person
  await setBlocked(ME, many[0], false)
  await expect(setBlocked(ME, BAD, true)).resolves.toBeUndefined()
}, 30_000)

it('tài khoản bị xóa giữa lúc kiểm tra và ghi: 404', async () => {
  const ghost = { ...(await getRepo().findUser(BAD))!, id: 'da-bi-xoa' }
  const real = getRepo().findUser
  vi.spyOn(getRepo(), 'findUser').mockImplementation(async (id) => (id === ghost.id ? ghost : real(id)))
  await expect(setBlocked(ME, ghost.id, true)).rejects.toMatchObject({ status: 404, message: 'Không tìm thấy người dùng' })
  expect(await listBlocked(ME)).toEqual([])
})
