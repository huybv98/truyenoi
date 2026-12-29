import { eq, inArray } from 'drizzle-orm'
import { POST as reportStory } from '@/app/api/v1/stories/[slug]/report/route'
import { POST as reportUser } from '@/app/api/v1/users/[id]/report/route'
import { db } from '@/server/db/client'
import { comments, notifications, stories, storyReports, user, userReports } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

vi.mock('@/server/session', async (orig) => ({ ...(await orig<typeof import('@/server/session')>()), getViewer: async () => ({ id: 'u-lam-nhi', name: 'x', email: 'x@x', avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null }) }))

// Real connections (no rollback): the story lock must keep two admins hiding at once from taking the count down twice.
const STORY = 'mua-ha-id'
const WRITER = 'u-tuan-kiet'
let made: string[] = []
afterEach(async () => {
  if (made.length) await db().delete(comments).where(inArray(comments.id, made))
  made = []
  await db().update(user).set({ mutedUntil: null }).where(eq(user.id, WRITER))
  await db().delete(storyReports)
  await db().delete(userReports)
  await db().delete(notifications).where(eq(notifications.text, 'Gỡ thử'))
  await db().update(stories).set({ moderation: 'approved', moderationNote: null }).where(eq(stories.id, STORY))
})
const count = async () => (await db().select({ n: stories.commentCount }).from(stories).where(eq(stories.id, STORY)))[0].n

it('hai admin cùng ẩn một bình luận có trả lời: xóa một lần, số bình luận giảm đúng 2', async () => {
  const repo = getRepo()
  const before = await count()
  const now = new Date().toISOString()
  const writer = { id: WRITER, name: 'Tuấn Kiệt', avatarUrl: null }
  const root = await repo.insertComment({ storyId: STORY, parentId: null, user: writer, body: 'Gốc', chapterN: null, createdAt: now })
  const reply = await repo.insertComment({ storyId: STORY, parentId: root.id, user: { ...writer, id: 'u-mai-chi', name: 'Mai Chi' }, body: 'Trả lời', chapterN: null, createdAt: now })
  made = [root.id, reply.id]
  await repo.insertReport({ commentId: root.id, userId: 'u-lam-nhi', reason: 'Spam', createdAt: now })
  const until = new Date(Date.now() + 86_400_000).toISOString()
  const done = await Promise.all([repo.hideReported('comment', root.id, until), repo.hideReported('comment', root.id, until)])
  expect(done.filter(Boolean)).toHaveLength(1)
  expect(await count()).toBe(before)
  expect(await repo.findComment(reply.id)).toBeNull()
  expect(await repo.findMutedUntil(WRITER)).toBe(until)
})

it('hai admin cùng gỡ một truyện, cùng khóa một người: mỗi việc một lần, một thông báo', async () => {
  const repo = getRepo()
  const now = new Date().toISOString()
  const notice = { userId: WRITER, text: 'Gỡ thử', href: '/tac-gia', now }
  await repo.insertStoryReport({ storyId: STORY, userId: 'u-lam-nhi', reason: 'spam', note: null, createdAt: now })
  await repo.insertUserReport({ reportedId: WRITER, userId: 'u-lam-nhi', reason: 'spam', note: null, createdAt: now })
  const taken = await Promise.all([1, 2].map(() => repo.takeDownReported(STORY, { note: 'Gỡ', notice })))
  expect(taken.filter(Boolean)).toHaveLength(1)
  expect(await db().select().from(notifications).where(eq(notifications.text, 'Gỡ thử'))).toHaveLength(1)
  const until = new Date(Date.now() + 86_400_000).toISOString()
  expect((await Promise.all([1, 2].map(() => repo.hideReported('user', WRITER, until)))).filter(Boolean)).toHaveLength(1)
  expect(await repo.findMutedUntil(WRITER)).toBe(until)
})

it('cùng một người gửi hai báo cáo một lúc: một dòng, không lỗi; đối tượng vừa bị xóa là 404', async () => {
  const repo = getRepo()
  const createdAt = new Date().toISOString()
  const row = { userId: 'u-lam-nhi', reason: 'spam' as const, note: null, createdAt }
  await Promise.all([1, 2].flatMap(() => [repo.insertStoryReport({ ...row, storyId: STORY }), repo.insertUserReport({ ...row, reportedId: WRITER })]))
  expect(await db().select().from(storyReports)).toHaveLength(1)
  expect(await db().select().from(userReports)).toHaveLength(1)
  await expect(repo.insertStoryReport({ ...row, storyId: 'khong-co' })).rejects.toMatchObject({ status: 404 })
  await expect(repo.insertUserReport({ ...row, reportedId: 'khong-co' })).rejects.toMatchObject({ status: 404 })
})

it('ghi chú có ký tự NUL: vẫn gửi được, ký tự đó bị bỏ', async () => {
  const req = () => new Request('http://x', { method: 'POST', body: JSON.stringify({ reason: 'spam', note: 'Chương\u0000 3' }) })
  expect((await reportStory(req(), { params: Promise.resolve({ slug: 'mua-ha-nam-ay' }) })).status).toBe(204)
  expect((await reportUser(req(), { params: Promise.resolve({ id: WRITER }) })).status).toBe(204)
  expect(await db().select({ note: storyReports.note }).from(storyReports)).toEqual([{ note: 'Chương 3' }])
  expect(await db().select({ note: userReports.note }).from(userReports)).toEqual([{ note: 'Chương 3' }])
})
