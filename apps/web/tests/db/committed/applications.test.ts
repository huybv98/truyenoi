import { eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { authorApplications, notifications, user } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// Real connections (no rollback): the unique index and the pending check in the UPDATE must hold across transactions.
const USER = 'u-tuan-kiet' // a seeded reader with no application
afterEach(async () => {
  await db().delete(authorApplications).where(eq(authorApplications.userId, USER))
  await db().delete(notifications).where(eq(notifications.userId, USER))
  await db().update(user).set({ role: 'reader' }).where(eq(user.id, USER))
})

const apply = () => getRepo().insertApplication({ userId: USER, penName: 'Bút', intro: 'Giới thiệu dài', sampleUrl: null, now: new Date().toISOString() })

it('hai đơn gửi cùng lúc: một được, một 409', async () => {
  const results = await Promise.allSettled([apply(), apply()])
  expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected'])
  expect(results.find((r) => r.status === 'rejected')).toMatchObject({ reason: { status: 409, code: 'CONFLICT' } })
})
it('hai admin duyệt cùng lúc: đúng một lần đổi, một thông báo', async () => {
  const a = await apply()
  const now = new Date().toISOString()
  const notice = { userId: USER, text: 'Duyệt', href: '/tac-gia', now }
  const decided = await Promise.all([
    getRepo().decideApplication(a.id, { status: 'approved', note: null, by: 'u-thu-ha', now, notice }),
    getRepo().decideApplication(a.id, { status: 'rejected', note: 'x', by: 'u-thu-ha', now, notice }),
  ])
  expect(decided.filter(Boolean)).toHaveLength(1)
  expect(await db().select().from(notifications).where(eq(notifications.userId, USER))).toHaveLength(1)
})
