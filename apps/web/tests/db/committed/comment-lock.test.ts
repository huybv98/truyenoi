import { eq, inArray } from 'drizzle-orm'
import { Client } from 'pg'
import { db } from '@/server/db/client'
import { stories, user } from '@/server/db/schema'
import { getRepo } from '@/server/repo'
import { waitForLockWaiters } from './lock-waiters'

// Real pool connections (no per-test rollback). Users and the story are this file's own; deleting them drops the rest.
const WRITER = 'khoa-bl-viet'
const READER = 'khoa-bl-doc'
const STORY = 'khoa-bl-truyen'
const now = () => new Date().toISOString()
const say = (by: string, parentId: string | null = null) =>
  getRepo().insertComment({ storyId: STORY, parentId, user: { id: by, name: by, avatarUrl: null }, body: 'x', chapterN: null, createdAt: now() })
const settled = async (...work: Promise<unknown>[]) => (await Promise.allSettled(work)).map((r) => (r.status === 'fulfilled' ? r.value : (r.reason as { status?: number }).status ?? String((r.reason as Error).cause)))

let blocker: Client
beforeEach(async () => {
  blocker = new Client({ connectionString: process.env.DATABASE_URL })
  await blocker.connect()
  await db().insert(user).values([WRITER, READER].map((id) => ({ id, name: id, email: `${id}@example.com` })))
  await db().insert(stories).values({ id: STORY, slug: STORY, title: STORY, titleNorm: STORY, type: 'text', status: 'ongoing', authorId: STORY, authorName: STORY, authorNorm: STORY })
})
afterEach(async () => {
  await blocker.query('rollback')
  await blocker.end()
  await db().delete(stories).where(eq(stories.id, STORY))
  await db().delete(user).where(inArray(user.id, [WRITER, READER]))
})

it('bỏ thích đúng lúc bình luận bị xóa: báo bình luận không còn, không khóa chéo', async () => {
  const repo = getRepo()
  const c = await say(WRITER)
  await repo.setLike(c.id, READER, true)
  await repo.insertReport({ commentId: c.id, userId: READER, reason: 'x', createdAt: now() })
  await blocker.query('begin')
  await blocker.query('select 1 from comments where id = $1 for share', [c.id])
  // The deletion is first in line for the comment; the unlike must not hold its like while it waits behind.
  const hidden = repo.hideReported('comment', c.id, null)
  await waitForLockWaiters(1)
  const unlike = repo.setLike(c.id, READER, false)
  await waitForLockWaiters(2)
  await blocker.query('commit')
  expect(await settled(hidden, unlike)).toEqual([true, 404])
})

it('một lượt thích còn đang chờ không chặn người khác trả lời bình luận đó', async () => {
  const c = await say(WRITER)
  await getRepo().setLike(c.id, READER, true)
  await blocker.query('begin')
  await blocker.query('select 1 from comment_likes where comment_id = $1 for update', [c.id])
  // It has the comment and waits for the like.
  const unlike = getRepo().setLike(c.id, READER, false)
  await waitForLockWaiters(1)
  await say(WRITER, c.id)
  await blocker.query('commit')
  expect(await unlike).toBe(0)
})

it('trả lời lúc nơi khác đang giữ truyện rồi xóa bình luận gốc: báo bình luận không còn, không khóa chéo', async () => {
  const root = await say(WRITER)
  await blocker.query('begin')
  await blocker.query('update stories set comment_count = comment_count - 1 where id = $1', [STORY])
  // The reply must wait for the story before it touches its root, which the other side takes second.
  const reply = say(READER, root.id)
  await waitForLockWaiters(1)
  const deleted = blocker.query('delete from comments where id = $1', [root.id]).then((r) => r.rowCount)
  const committed = deleted.then(() => blocker.query('commit')).then(() => 'commit')
  expect(await settled(deleted, committed, reply)).toEqual([1, 'commit', 404])
  expect((await getRepo().findStoryById(STORY))!.commentCount).toBe(0)
})
