import { eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { chapterReports, notifications } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// Real connections (no rollback): the chapter lock must keep two reports at once from sending the owner two notices.
const CHAPTER = 'kiem-tam-id:3'
const HREF = `/tac-gia/truyen/kiem-tam-id?baoloi=${CHAPTER}`
afterEach(async () => {
  await db().delete(chapterReports).where(eq(chapterReports.chapterId, CHAPTER))
  await db().delete(notifications).where(eq(notifications.href, HREF))
})

it('hai người cùng báo lỗi một chương: hai báo cáo, chủ truyện nhận một thông báo', async () => {
  const repo = getRepo()
  const owner = (await repo.findStoryById('kiem-tam-id'))!.ownerId!
  const now = new Date().toISOString()
  const notice = { userId: owner, text: 'Chương 3 bị báo lỗi', href: HREF, now, since: new Date(Date.now() - 3_600_000).toISOString() }
  const done = await Promise.all(['u-kiem-khach', 'u-lam-nhi', 'u-mai-chi'].map((userId) =>
    repo.insertChapterReport({ chapterId: CHAPTER, userId, reason: 'typo', note: null, createdAt: now }, notice)))
  expect(done).toEqual([true, true, true])
  expect(await db().select().from(notifications).where(eq(notifications.href, HREF))).toHaveLength(1)
  expect((await repo.listChapterReports('kiem-tam-id'))[0].reportCount).toBe(3)
})
