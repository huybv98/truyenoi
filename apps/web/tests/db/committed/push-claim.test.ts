import { eq, inArray, like } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { notifications, pushTickets, session } from '@/server/db/schema'
import type { ExpoMessage } from '@/server/expo-push'
import { getRepo } from '@/server/repo'
import { deliverPushes } from '@/server/services/push'

// Real pool connections (no per-test rollback): everything written here is removed again; the devices go with their session.
let parked: string[] = []
afterEach(async () => {
  await db().delete(notifications).where(like(notifications.id, 'claim-%'))
  await db().delete(pushTickets).where(like(pushTickets.id, 'claim-%'))
  await db().delete(session).where(inArray(session.id, ['s-claim']))
  if (parked.length) await db().update(notifications).set({ pushed: false }).where(inArray(notifications.id, parked))
})

it('các lượt gửi chạy song song: mỗi thông báo tới trình duyệt và app đúng một lần', async () => {
  parked = (await db().update(notifications).set({ pushed: true }).returning({ id: notifications.id })).map((r) => r.id)
  await db().insert(session).values({ id: 's-claim', userId: 'u1', token: 't-claim', expiresAt: new Date('2030-01-01') })
  await getRepo().savePushSubscription({ endpoint: 'e-claim', userId: 'u1', sessionId: 's-claim', p256dh: 'p', auth: 'a', now: new Date().toISOString() })
  await getRepo().savePushDevice({ token: 't-claim', userId: 'u1', sessionId: 's-claim', platform: 'android', now: new Date().toISOString() })
  const ids = Array.from({ length: 30 }, (_, i) => `claim-${i}`)
  await db().insert(notifications).values(ids.map((id) => ({ id, userId: 'u1', kind: 'system' as const, text: 'x', href: '/' })))
  const got: string[] = []
  const send = async (_t: unknown, payload: string) => { got.push((JSON.parse(payload) as { id: string }).id); return 'ok' as const }
  const gotApp: string[] = []
  const sendApp = async (messages: ExpoMessage[]) => { gotApp.push(...messages.map((m) => m.data.id)); return [] }
  await Promise.all(Array.from({ length: 3 }, () => deliverPushes({ send, sendApp })))
  expect(got.sort()).toEqual([...ids].sort())
  expect(gotApp.sort()).toEqual([...ids].sort())
})
it('hai lượt lấy phiếu: không chung phiếu nào và không chờ nhau', async () => {
  const at = '2026-01-01T00:00:00.000Z'
  await getRepo().saveTickets(Array.from({ length: 5 }, (_, i) => ({ id: `claim-${i}`, token: `t${i}` })), at)
  const idsOf = (rows: { id: string }[]) => rows.map((r) => r.id).sort()
  await db().transaction(async (tx) => {
    // Another run holds the first ticket and is not finished.
    await tx.select().from(pushTickets).where(eq(pushTickets.id, 'claim-0')).for('update')
    expect(idsOf(await getRepo().takeTickets(at, 2))).toEqual(['claim-1', 'claim-2'])
  })
  expect(idsOf(await getRepo().takeTickets(at, 5))).toEqual(['claim-0', 'claim-3', 'claim-4'])
})
