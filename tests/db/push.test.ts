import { asc, eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { pushSubscriptions, session } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

const at = (min: number) => new Date(Date.UTC(2026, 11, 22, 1, min)).toISOString()
const addSession = (id: string, userId: string) => db().insert(session).values({ id, userId, token: `t-${id}`, expiresAt: new Date('2027-01-01') })
const device = (endpoint: string, o: { userId?: string; sessionId?: string; min?: number } = {}) =>
  getRepo().savePushSubscription({ endpoint, userId: o.userId ?? 'u1', sessionId: o.sessionId ?? 's1', p256dh: 'p', auth: 'a', now: at(o.min ?? 0) })
const devices = () => db().select().from(pushSubscriptions).orderBy(asc(pushSubscriptions.createdAt))

beforeEach(async () => { await addSession('s1', 'u1'); await addSession('s2', 'u-khac') })

describe('thiết bị', () => {
  it('đăng ký lại cùng endpoint: một dòng, chuyển sang người và phiên mới', async () => {
    await device('e1')
    await device('e1', { userId: 'u-khac', sessionId: 's2', min: 1 })
    expect(await devices()).toMatchObject([{ endpoint: 'e1', userId: 'u-khac', sessionId: 's2', createdAt: new Date(at(1)) }])
  })
  it('thiết bị thứ 11 đẩy cái cũ nhất ra, không đụng người khác', async () => {
    await device('khac', { userId: 'u-khac', sessionId: 's2' })
    for (let i = 1; i <= 11; i++) await device(`e${i}`, { min: i })
    const left = (await devices()).map((d) => d.endpoint)
    expect(left).toEqual(['khac', ...Array.from({ length: 10 }, (_, i) => `e${i + 2}`)])
  })
  it('xóa phiên thì mất thiết bị của phiên đó, không mất của phiên khác', async () => {
    await device('e1')
    await device('e2', { userId: 'u-khac', sessionId: 's2' })
    await db().delete(session).where(eq(session.id, 's1'))
    expect((await devices()).map((d) => d.endpoint)).toEqual(['e2'])
  })
  it('xóa theo endpoint, không có thì không lỗi', async () => {
    await device('e1')
    await getRepo().deletePushSubscription('la')
    await getRepo().deletePushSubscription('e1')
    expect(await devices()).toEqual([])
  })
})
