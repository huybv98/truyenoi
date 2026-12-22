import { asc, eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { notifications, pushSubscriptions, session, stories } from '@/server/db/schema'
import type { PushTarget } from '@/server/push-send'
import { getRepo } from '@/server/repo'
import { deliverPushes } from '@/server/services/push'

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

describe('gửi', () => {
  const HOUR = 3600_000
  let sent: { endpoint: string; payload: { id: string; body: string; href: string; tag: string } }[] = []
  const send = async (t: PushTarget, payload: string) => { sent.push({ endpoint: t.endpoint, payload: JSON.parse(payload) }); return 'ok' as const }
  const notice = (id: string, o: Partial<typeof notifications.$inferInsert> = {}) =>
    db().insert(notifications).values({ id, userId: 'u1', kind: 'new_chapter', text: 'Mùa Hạ Năm Ấy vừa có chương 5.', href: '/truyen/mua-ha-nam-ay/chuong/5', ...o })
  const waiting = async () => (await db().select({ id: notifications.id }).from(notifications).where(eq(notifications.pushed, false)).orderBy(asc(notifications.id))).map((r) => r.id)

  beforeEach(async () => { sent = []; await db().update(notifications).set({ pushed: true }) })

  it('gửi tới mọi thiết bị của người nhận, đúng payload', async () => {
    const [story] = await db().select({ id: stories.id }).from(stories).where(eq(stories.slug, 'mua-ha-nam-ay'))
    await device('e1'); await device('e2'); await device('khac', { userId: 'u-khac', sessionId: 's2' })
    await notice('a')
    await notice('b', { kind: 'reply', text: 'Lan đã trả lời bình luận của bạn ở Mùa Hạ Năm Ấy.', href: '/truyen/mua-ha-nam-ay/binh-luan' })
    await deliverPushes({ send })
    expect(sent.filter((s) => s.payload.id === 'a').map((s) => s.endpoint).sort()).toEqual(['e1', 'e2'])
    expect(sent.find((s) => s.payload.id === 'a')!.payload).toEqual({ id: 'a', body: 'Mùa Hạ Năm Ấy vừa có chương 5.', href: '/truyen/mua-ha-nam-ay/chuong/5', tag: `story:${story.id}` })
    expect(sent.find((s) => s.payload.id === 'b')!.payload.tag).toBe('notice:b')
    expect(sent).toHaveLength(4)
    expect(await waiting()).toEqual([])
    await deliverPushes({ send })
    expect(sent).toHaveLength(4)
  })
  it('truyện 18+, truyện đã xóa, link không trỏ tới truyện: không lộ tên trong chữ và tag', async () => {
    await db().update(stories).set({ adult: true }).where(eq(stories.slug, 'mua-ha-nam-ay'))
    await device('e1')
    await notice('a')
    await notice('b', { text: 'Truyện Đã Xóa vừa có chương 1.', href: '/truyen/da-xoa/chuong/1' })
    await notice('c', { kind: 'system', text: 'Truyện Mùa Hạ Năm Ấy bị từ chối: x', href: '/tac-gia' })
    await deliverPushes({ send })
    const by = Object.fromEntries(sent.map((s) => [s.payload.id, s.payload]))
    expect([by.a.body, by.b.body, by.c.body]).toEqual(['Truyện bạn theo dõi vừa có chương mới.', 'Truyện bạn theo dõi vừa có chương mới.', 'Bạn có thông báo mới từ Truyện Ơi.'])
    expect(by.a.href).toBe('/truyen/mua-ha-nam-ay/chuong/5')
    for (const p of sent) expect(p.payload.tag).not.toMatch(/mua-ha-nam-ay|da-xoa/)
  })
  it('bỏ qua và đánh dấu: đã đọc, loại đã tắt, không có thiết bị, quá 48 giờ', async () => {
    await device('e1')
    await getRepo().saveNotifySettings('u1', { mutedKinds: ['reply'] })
    await notice('doc', { read: true })
    await notice('tat', { kind: 'reply' })
    await notice('khong-may', { userId: 'u-khac' })
    await notice('cu', { createdAt: new Date(Date.now() - 49 * HOUR) })
    await notice('con-han', { createdAt: new Date(Date.now() - 47 * HOUR) })
    await deliverPushes({ send })
    expect(sent.map((s) => s.payload.id)).toEqual(['con-han'])
    expect(await waiting()).toEqual([])
  })
  it('một máy gone, một máy lỗi, một máy tốt: chỉ xóa máy gone, máy tốt vẫn nhận', async () => {
    await device('gone'); await device('loi'); await device('nem'); await device('tot')
    await notice('a'); await notice('b')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const got: string[] = []
    await deliverPushes({ send: async (t) => {
      if (t.endpoint === 'nem') throw new Error('mất mạng')
      if (t.endpoint === 'tot') got.push(t.endpoint)
      return t.endpoint === 'gone' ? 'gone' : t.endpoint === 'loi' ? 'failed' : 'ok'
    } })
    log.mockRestore()
    expect(got).toHaveLength(2)
    expect((await devices()).map((d) => d.endpoint).sort()).toEqual(['loi', 'nem', 'tot'])
  })
  it('hết ngân sách thì phần còn lại vẫn chờ, cũ nhất đi trước', async () => {
    await device('e1')
    const id = (i: number) => `n${String(i).padStart(2, '0')}`
    for (let i = 0; i < 25; i++) await notice(id(i), { createdAt: new Date(Date.now() - (30 - i) * 1000) })
    await deliverPushes({ send, budgetMs: 0 })
    expect(sent).toHaveLength(20)
    expect(await waiting()).toEqual([20, 21, 22, 23, 24].map(id))
    await deliverPushes({ send })
    expect(await waiting()).toEqual([])
  })
  it('thiếu khóa VAPID và không truyền send: không đổi dòng nào', async () => {
    await device('e1'); await notice('a')
    await deliverPushes()
    expect(await waiting()).toEqual(['a'])
  })
})
