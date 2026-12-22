import { eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { copyrightClaims, notifications, stories } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// Real connections (no rollback): only one of two admins deciding the same claim may take the story down and notify.
const STORY = 'hai-tac-id' // owned by u1
afterEach(async () => {
  await db().delete(copyrightClaims).where(eq(copyrightClaims.storyId, STORY))
  await db().delete(notifications).where(eq(notifications.text, 'Gỡ thử'))
  await db().update(stories).set({ moderation: 'approved', moderationNote: null }).where(eq(stories.id, STORY))
})

it('hai admin cùng quyết định một khiếu nại: đúng một lần, một thông báo', async () => {
  const repo = getRepo()
  const now = new Date().toISOString()
  const c = await repo.insertClaim({ storyId: STORY, userId: 'u-kiem-khach', name: 'Bản', email: 'ban@example.com', description: 'Tôi là tác giả gốc.', evidenceUrl: null, now })
  const notice = { userId: 'u1', text: 'Gỡ thử', href: '/tac-gia', now }
  const done = await Promise.all([
    repo.decideClaim(c.id, { status: 'removed', by: 'u-thu-ha', now, note: 'Gỡ do khiếu nại bản quyền', notice }),
    repo.decideClaim(c.id, { status: 'removed', by: 'u-thu-ha', now, note: 'Gỡ do khiếu nại bản quyền', notice }),
  ])
  expect(done.filter(Boolean)).toHaveLength(1)
  expect(await db().select().from(notifications).where(eq(notifications.text, 'Gỡ thử'))).toHaveLength(1)
  expect((await repo.findStoryById(STORY))!.moderation).toBe('rejected')
})
