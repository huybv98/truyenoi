import { eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { notifications, stories } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// Real connections (no rollback): two admins restore the same taken-down story at once.
const STORY = 'hai-tac-id' // owned by u1
const NOTE = 'Gỡ do khiếu nại bản quyền'
afterEach(async () => {
  await db().delete(notifications).where(eq(notifications.text, 'Khôi phục thử'))
  await db().update(stories).set({ moderation: 'approved', moderationNote: null }).where(eq(stories.id, STORY))
})

it('hai admin cùng khôi phục: đúng một lần, một thông báo', async () => {
  const repo = getRepo()
  await repo.updateStory(STORY, { moderation: 'rejected', moderationNote: NOTE })
  const notice = { userId: 'u1', text: 'Khôi phục thử', href: '/truyen/hai-tac-bien-suong', now: new Date().toISOString() }
  const done = await Promise.all([repo.restoreStory(STORY, { note: NOTE, notice }), repo.restoreStory(STORY, { note: NOTE, notice })])
  expect(done.filter(Boolean)).toHaveLength(1)
  expect(await db().select().from(notifications).where(eq(notifications.text, 'Khôi phục thử'))).toHaveLength(1)
  expect(await repo.findStoryById(STORY)).toMatchObject({ moderation: 'approved', moderationNote: null })
})
