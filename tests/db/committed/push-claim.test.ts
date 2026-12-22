import { inArray, like } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { notifications, session } from '@/server/db/schema'
import { getRepo } from '@/server/repo'
import { deliverPushes } from '@/server/services/push'

// Real pool connections (no per-test rollback): everything written here is removed again; the device goes with its session.
let parked: string[] = []
afterEach(async () => {
  await db().delete(notifications).where(like(notifications.id, 'claim-%'))
  await db().delete(session).where(inArray(session.id, ['s-claim']))
  if (parked.length) await db().update(notifications).set({ pushed: false }).where(inArray(notifications.id, parked))
})

it('hai lượt gửi chạy song song: mỗi thông báo gửi đúng một lần', async () => {
  parked = (await db().update(notifications).set({ pushed: true }).returning({ id: notifications.id })).map((r) => r.id)
  await db().insert(session).values({ id: 's-claim', userId: 'u1', token: 't-claim', expiresAt: new Date('2030-01-01') })
  await getRepo().savePushSubscription({ endpoint: 'e-claim', userId: 'u1', sessionId: 's-claim', p256dh: 'p', auth: 'a', now: new Date().toISOString() })
  const ids = Array.from({ length: 30 }, (_, i) => `claim-${i}`)
  await db().insert(notifications).values(ids.map((id) => ({ id, userId: 'u1', kind: 'system' as const, text: 'x', href: '/' })))
  const got: string[] = []
  const send = async (_t: unknown, payload: string) => { got.push((JSON.parse(payload) as { id: string }).id); return 'ok' as const }
  await Promise.all([deliverPushes({ send }), deliverPushes({ send }), deliverPushes({ send })])
  expect(got.sort()).toEqual([...ids].sort())
})
