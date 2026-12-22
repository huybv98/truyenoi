import { eq, inArray } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { comments, stories, user } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// Real connections (no rollback): the story lock must keep two admins hiding at once from taking the count down twice.
const STORY = 'mua-ha-id'
const WRITER = 'u-tuan-kiet'
let made: string[] = []
afterEach(async () => {
  if (made.length) await db().delete(comments).where(inArray(comments.id, made))
  made = []
  await db().update(user).set({ mutedUntil: null }).where(eq(user.id, WRITER))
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
