import { asc, eq } from 'drizzle-orm'
import type { MockInstance } from 'vitest'
import { db } from '@/server/db/client'
import { notifications, pushDevices, pushSubscriptions, pushTickets, session, stories } from '@/server/db/schema'
import type { ServerEnv } from '@/server/env'
import type { PushTarget } from '@/server/push-send'
import { getRepo } from '@/server/repo'
import { deliverPushes } from '@/server/services/push'

// What this server can send with; each test of the app's side turns its keys on.
const keys = vi.hoisted((): Partial<Pick<ServerEnv, 'vapid' | 'expoAccessToken'>> => ({}))
vi.mock('@/server/env', async (original) => {
  const real = await original<typeof import('@/server/env')>()
  return { ...real, serverEnv: () => ({ ...real.serverEnv(), ...keys }) }
})
const web = vi.hoisted(() => ({ sendNotification: vi.fn<(to: { endpoint: string }, payload: string) => Promise<void>>() }))
vi.mock('web-push', () => ({ default: { ...web, WebPushError: class extends Error {} } }))

const at = (min: number) => new Date(Date.UTC(2026, 11, 22, 1, min)).toISOString()
const addSession = (id: string, userId: string) => db().insert(session).values({ id, userId, token: `t-${id}`, expiresAt: new Date('2027-01-01') })
const device = (endpoint: string, o: { userId?: string; sessionId?: string; min?: number } = {}) =>
  getRepo().savePushSubscription({ endpoint, userId: o.userId ?? 'u1', sessionId: o.sessionId ?? 's1', p256dh: 'p', auth: 'a', now: at(o.min ?? 0) })
const devices = () => db().select().from(pushSubscriptions).orderBy(asc(pushSubscriptions.createdAt))

const tok = (name: string) => `ExponentPushToken[${name}-0123456789]`
const phone = (name: string, o: { userId?: string; sessionId?: string; min?: number; now?: string; platform?: 'android' | 'ios' } = {}) =>
  getRepo().savePushDevice({ token: tok(name), userId: o.userId ?? 'u1', sessionId: o.sessionId ?? 's1', platform: o.platform ?? 'android', now: o.now ?? at(o.min ?? 0) })
const phones = async () => (await db().select().from(pushDevices).orderBy(asc(pushDevices.createdAt), asc(pushDevices.token)))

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

describe('điện thoại', () => {
  it('đăng ký lại cùng token: một dòng, chuyển sang người và phiên mới', async () => {
    await phone('a')
    await phone('a', { userId: 'u-khac', sessionId: 's2', min: 1, platform: 'ios' })
    expect(await phones()).toEqual([{ token: tok('a'), userId: 'u-khac', sessionId: 's2', platform: 'ios', createdAt: new Date(at(1)) }])
  })
  it('máy thứ 11 đẩy cái cũ nhất ra, không đụng người khác và không đụng trình duyệt', async () => {
    await device('e1')
    await phone('khac', { userId: 'u-khac', sessionId: 's2' })
    for (let i = 1; i <= 11; i++) await phone(`m${i}`, { min: i })
    expect((await phones()).map((d) => d.token)).toEqual(['khac', ...Array.from({ length: 10 }, (_, i) => `m${i + 2}`)].map(tok))
    expect(await devices()).toHaveLength(1)
  })
  it('đăng xuất: máy của phiên đó biến mất, máy của phiên khác còn', async () => {
    await phone('a')
    await phone('b', { userId: 'u-khac', sessionId: 's2' })
    await db().delete(session).where(eq(session.id, 's1'))
    expect((await phones()).map((d) => d.token)).toEqual([tok('b')])
  })
  it('xóa theo token, không có thì không lỗi', async () => {
    await phone('a'); await phone('b')
    await getRepo().deletePushDevice(tok('la'))
    await getRepo().deletePushDevice(tok('a'))
    expect((await phones()).map((d) => d.token)).toEqual([tok('b')])
  })
})

const HOUR = 3600_000
const notice = (id: string, o: Partial<typeof notifications.$inferInsert> = {}) =>
  db().insert(notifications).values({ id, userId: 'u1', kind: 'new_chapter', text: 'Mùa Hạ Năm Ấy vừa có chương 5.', href: '/truyen/mua-ha-nam-ay/chuong/5', ...o })
const waiting = async () => (await db().select({ id: notifications.id }).from(notifications).where(eq(notifications.pushed, false)).orderBy(asc(notifications.id))).map((r) => r.id)

describe('gửi', () => {
  let sent: { endpoint: string; payload: { id: string; body: string; href: string; tag: string } }[] = []
  const send = async (t: PushTarget, payload: string) => { sent.push({ endpoint: t.endpoint, payload: JSON.parse(payload) }); return 'ok' as const }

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
  it('thông báo thuộc loại đã tắt được ghi giữa hai câu lệnh nhận lô: không gửi, lượt sau đánh dấu', async () => {
    await device('e1')
    await getRepo().saveNotifySettings('u1', { mutedKinds: ['reply'] })
    await notice('thuong')
    const outer = db()
    const transaction = outer.transaction.bind(outer)
    const spy = vi.spyOn(outer, 'transaction').mockImplementationOnce((run) => transaction((tx) => {
      const execute = tx.execute.bind(tx)
      // The first statement has run; the second has not.
      vi.spyOn(tx, 'execute').mockImplementationOnce((async (q: Parameters<typeof execute>[0]) => { const r = await execute(q); await notice('tat', { kind: 'reply' }); return r }) as unknown as typeof tx.execute)
      return run(tx)
    }))
    await deliverPushes({ send })
    spy.mockRestore()
    expect(sent.map((s) => s.payload.id)).toEqual(['thuong'])
    expect(await waiting()).toEqual(['tat'])
    await deliverPushes({ send })
    expect(sent).toHaveLength(1)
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
  it('không có khóa nào và không truyền send: không đổi dòng nào', async () => {
    await device('e1'); await phone('a'); await notice('a')
    await deliverPushes()
    expect(await waiting()).toEqual(['a'])
  })
})

describe('gửi cho app', () => {
  const MIN = 60_000
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString()
  // Expo at the network's edge. gone: tokens it no longer knows when a message is sent. receipts: what it answers later, by ticket.
  // during: what happens elsewhere while a message is being sent.
  let expo: { sent: { to: string; body: string; data: unknown; tag?: string; collapseId?: string }[]; bodies: string[]; asked: string[][]; gone: string[]; receipts: Record<string, unknown>; fail: (() => Response) | null; during: (() => Promise<unknown>) | null }
  const notRegistered = (token: string) => ({ status: 'error', message: `"${token}" is not registered`, details: { error: 'DeviceNotRegistered' } })
  let log: MockInstance<typeof console.error>
  const tickets = async () => (await db().select().from(pushTickets).orderBy(asc(pushTickets.id))).map((t) => [t.id, t.token])

  beforeEach(async () => {
    keys.expoAccessToken = 'bi-mat'
    keys.vapid = { publicKey: 'p', privateKey: 'k' }
    expo = { sent: [], bodies: [], asked: [], gone: [], receipts: {}, fail: null, during: null }
    web.sendNotification.mockReset().mockResolvedValue()
    log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
      if (expo.fail) return expo.fail()
      const body: unknown = JSON.parse(init.body)
      if (url.endsWith('/getReceipts')) { expo.asked.push((body as { ids: string[] }).ids); return Response.json({ data: expo.receipts }) }
      const messages = body as typeof expo.sent
      expo.bodies.push(init.body)
      expo.sent.push(...messages)
      await expo.during?.()
      return Response.json({ data: messages.map((m, i) => (expo.gone.includes(m.to) ? notRegistered(m.to) : { status: 'ok', id: `p${expo.bodies.length}-${i}` })) })
    })
    await db().update(notifications).set({ pushed: true })
  })
  afterEach(() => { delete keys.expoAccessToken; delete keys.vapid; log.mockRestore(); vi.unstubAllGlobals() })

  it('một thông báo, người có 1 trình duyệt và 2 điện thoại: đúng 3 lần gửi', async () => {
    const [story] = await db().select({ id: stories.id }).from(stories).where(eq(stories.slug, 'mua-ha-nam-ay'))
    await device('e1'); await phone('a'); await phone('i', { platform: 'ios' }); await phone('khac', { userId: 'u-khac', sessionId: 's2' })
    await notice('n')
    await deliverPushes()
    await deliverPushes()
    expect(web.sendNotification.mock.calls.map(([t]) => t.endpoint)).toEqual(['e1'])
    const both = { body: 'Mùa Hạ Năm Ấy vừa có chương 5.', data: { id: 'n', href: '/truyen/mua-ha-nam-ay/chuong/5' } }
    expect(expo.sent.sort((x, y) => x.to.localeCompare(y.to))).toEqual([
      expect.objectContaining({ to: tok('a'), ...both, tag: `story:${story.id}` }), expect.objectContaining({ to: tok('i'), ...both, collapseId: `story:${story.id}` }),
    ])
    expect(await waiting()).toEqual([])
  })
  it('hai người trong cùng một lượt: thông báo của ai chỉ tới máy của người đó', async () => {
    await device('e1'); await phone('a')
    await device('e2', { userId: 'u-khac', sessionId: 's2' }); await phone('khac', { userId: 'u-khac', sessionId: 's2' })
    await notice('cua-u1'); await notice('cua-khac', { userId: 'u-khac' })
    await deliverPushes()
    expect(expo.sent.map((m) => [(m.data as { id: string }).id, m.to]).sort()).toEqual([['cua-khac', tok('khac')], ['cua-u1', tok('a')]])
    expect(web.sendNotification.mock.calls.map(([t, p]) => [(JSON.parse(p) as { id: string }).id, t.endpoint]).sort()).toEqual([['cua-khac', 'e2'], ['cua-u1', 'e1']])
  })
  it('chỉ có khóa Expo hoặc chỉ có VAPID: bên có khóa vẫn gửi', async () => {
    await device('e1'); await phone('a')
    delete keys.vapid
    await notice('chi-expo')
    await deliverPushes()
    expect([web.sendNotification.mock.calls.length, expo.sent.length]).toEqual([0, 1])
    keys.vapid = { publicKey: 'p', privateKey: 'k' }
    delete keys.expoAccessToken
    await getRepo().saveTickets([{ id: 'cu', token: tok('a') }], ago(HOUR))
    await notice('chi-vapid')
    await deliverPushes()
    expect([web.sendNotification.mock.calls.length, expo.sent.length]).toEqual([1, 1])
    // Without its key the app's side leaves the receipts alone, too.
    expect(await tickets()).toContainEqual(['cu', tok('a')])
    expect(await waiting()).toEqual([])
  })
  it('claimPushes: người chỉ có app không bị coi là không có máy', async () => {
    await phone('a'); await phone('i', { platform: 'ios', min: 1 })
    await notice('n'); await notice('khong-may', { userId: 'u-khac' })
    const claimed = await getRepo().claimPushes(20, ago(HOUR))
    expect(claimed).toEqual([expect.objectContaining({ id: 'n', targets: [], devices: expect.toSatisfy((d: { token: string }[]) => d.length === 2) })])
    expect(claimed[0].devices).toEqual(expect.arrayContaining([{ token: tok('a'), platform: 'android' }, { token: tok('i'), platform: 'ios' }]))
    expect(await waiting()).toEqual([])
  })
  it('truyện 18+: không có tên, slug hay id truyện ở bất cứ đâu trong nội dung gửi Expo; web giữ link và nhãn thật', async () => {
    const [story] = await db().select({ id: stories.id }).from(stories).where(eq(stories.slug, 'mua-ha-nam-ay'))
    await db().update(stories).set({ adult: true }).where(eq(stories.slug, 'mua-ha-nam-ay'))
    await device('e1'); await phone('a'); await phone('i', { platform: 'ios' })
    await notice('n')
    await notice('r', { kind: 'reply', text: 'Lan đã trả lời bình luận của bạn ở Mùa Hạ Năm Ấy.', href: '/truyen/mua-ha-nam-ay/binh-luan' })
    await deliverPushes()
    expect(expo.sent).toHaveLength(4)
    // The public API answers a story's id with its title.
    for (const b of expo.bodies) for (const secret of ['Mùa Hạ', 'mua-ha-nam-ay', story.id]) expect(b).not.toContain(secret)
    const n = expo.sent.find((m) => (m.data as { id: string }).id === 'n')!
    expect([n.body, n.data]).toEqual(['Truyện bạn theo dõi vừa có chương mới.', { id: 'n', href: '/thong-bao' }])
    expect(web.sendNotification.mock.calls.map(([, p]) => JSON.parse(p) as unknown)).toContainEqual(expect.objectContaining({ href: '/truyen/mua-ha-nam-ay/chuong/5', tag: `story:${story.id}` }))
  })
  it('chương mới của mọi truyện không được lộ tên dùng chung một nhãn, loại khác giữ nhãn riêng', async () => {
    await db().update(stories).set({ adult: true }).where(eq(stories.slug, 'mua-ha-nam-ay'))
    await phone('a'); await phone('i', { platform: 'ios' })
    await notice('n'); await notice('xoa', { text: 'Truyện Đã Xóa vừa có chương 1.', href: '/truyen/da-xoa/chuong/1' })
    await notice('r', { kind: 'reply', href: '/truyen/mua-ha-nam-ay/binh-luan' })
    await deliverPushes()
    const tags = Object.fromEntries(['n', 'xoa', 'r'].map((id) => [id, expo.sent.filter((m) => (m.data as { id: string }).id === id).map((m) => m.tag ?? m.collapseId)]))
    expect(tags).toEqual({ n: ['story:hidden', 'story:hidden'], xoa: ['story:hidden', 'story:hidden'], r: ['notice:r', 'notice:r'] })
  })
  it('gửi cho trình duyệt và app cùng lúc, bên này không chờ bên kia', async () => {
    await device('e1'); await phone('a'); await notice('n')
    let started = 0
    const met: string[] = []
    const meet = async (who: string) => { started++; await vi.waitFor(() => { expect(started).toBe(2) }); met.push(who) }
    await deliverPushes({ send: async () => { await meet('web'); return 'ok' }, sendApp: async () => { await meet('app'); return [] } })
    expect(met.sort()).toEqual(['app', 'web'])
  })
  it('DeviceNotRegistered ở phiếu gửi: xóa đúng máy đó, máy kia có phiếu chờ kiểm', async () => {
    await phone('mat'); await phone('tot')
    expo.gone = [tok('mat')]
    await notice('n')
    await deliverPushes()
    expect((await phones()).map((d) => d.token)).toEqual([tok('tot')])
    expect((await tickets()).map(([, token]) => token)).toEqual([tok('tot')])
    expect(expo.asked).toEqual([])
  })
  it('DeviceNotRegistered ở phiếu nhận: xóa đúng máy đó; phiếu chỉ được kiểm sau 15 phút', async () => {
    for (const n of ['mat', 'tot', 'moi']) await phone(n)
    await getRepo().saveTickets([{ id: 't-mat', token: tok('mat') }, { id: 't-tot', token: tok('tot') }], ago(16 * MIN))
    await getRepo().saveTickets([{ id: 't-moi', token: tok('moi') }], ago(14 * MIN))
    expo.receipts = { 't-mat': notRegistered(tok('mat')), 't-tot': { status: 'ok' } }
    await deliverPushes()
    expect(expo.asked.map((ids) => ids.sort())).toEqual([['t-mat', 't-tot']])
    expect((await phones()).map((d) => d.token)).toEqual(['moi', 'tot'].map(tok))
    expect(await tickets()).toEqual([['t-moi', tok('moi')]])
  })
  it('máy đăng ký lại sau lần gửi: phiếu nhận cũ không xóa nó; máy không đăng ký lại thì bị xóa', async () => {
    await phone('lai'); await phone('im')
    await getRepo().saveTickets([{ id: 't-lai', token: tok('lai') }, { id: 't-im', token: tok('im') }], ago(HOUR))
    await phone('lai', { now: ago(HOUR / 2) })
    // A later message reached it: the newer ticket must not lend its time to the old one.
    await getRepo().saveTickets([{ id: 't-lai-2', token: tok('lai') }], ago(20 * MIN))
    expo.receipts = { 't-lai': notRegistered(tok('lai')), 't-im': notRegistered(tok('im')), 't-lai-2': { status: 'ok' } }
    await deliverPushes()
    expect(expo.asked.flat()).toHaveLength(3)
    expect((await phones()).map((d) => d.token)).toEqual([tok('lai')])
  })
  it('máy đăng ký lại trong lúc đang gửi: lời từ chối của lần gửi đó không xóa nó', async () => {
    await phone('lai'); await phone('im'); await phone('tot')
    expo.gone = [tok('lai'), tok('im')]
    let started = 0
    expo.during = async () => {
      started = Date.now()
      await new Promise((r) => { setTimeout(r, 20) })
      await phone('lai', { now: new Date().toISOString() })
    }
    await notice('n')
    await deliverPushes()
    expect((await phones()).map((d) => d.token)).toEqual([tok('tot'), tok('lai')])
    // The ticket carries the time before the send, so its receipt spares a phone that registered meanwhile, too.
    expect((await db().select().from(pushTickets))[0].createdAt.getTime()).toBeLessThanOrEqual(started)
  })
  it('phiếu quá 24 giờ bị xóa hết, không hỏi và không chiếm chỗ của phiếu còn hạn', async () => {
    await phone('mat')
    await getRepo().saveTickets(Array.from({ length: 400 }, (_, i) => ({ id: `cu${i}`, token: tok('a') })), ago(25 * HOUR))
    await getRepo().saveTickets([{ id: 't-mat', token: tok('mat') }], ago(23 * HOUR))
    expo.receipts = { 't-mat': notRegistered(tok('mat')) }
    await deliverPushes()
    expect(expo.asked).toEqual([['t-mat']])
    expect(await tickets()).toEqual([])
    expect(await phones()).toEqual([])
  })
  it('mỗi lần kiểm tối đa 300 phiếu, cũ nhất trước; phiếu trùng id không lỗi', async () => {
    await getRepo().saveTickets(Array.from({ length: 300 }, (_, i) => ({ id: `t${i}`, token: tok('a') })), ago(HOUR))
    await getRepo().saveTickets([{ id: 't0', token: tok('b') }, { id: 'sau', token: tok('a') }], ago(HOUR / 2))
    await getRepo().saveTickets([], ago(HOUR))
    await deliverPushes()
    expect(expo.asked.map((ids) => ids.length)).toEqual([300])
    expect(await tickets()).toEqual([['sau', tok('a')]])
  })
  it('exp.host lỗi 500 hoặc quá 5 giây: không ném, máy còn nguyên, web vẫn nhận', async () => {
    await device('e1'); await phone('a')
    for (const [id, fail] of [['loi-500', () => Response.json({}, { status: 500 })], ['qua-gio', () => { throw new DOMException('x', 'TimeoutError') }]] as const) {
      expo.fail = fail
      await notice(id)
      await getRepo().saveTickets([{ id: `t-${id}`, token: tok('a') }], ago(HOUR))
      await deliverPushes()
    }
    expect((await phones()).map((d) => d.token)).toEqual([tok('a')])
    expect(web.sendNotification).toHaveBeenCalledTimes(2)
    expect(await waiting()).toEqual([])
  })
  it('cơ sở dữ liệu lỗi lúc xóa máy hoặc lấy phiếu: không ném, log không có token', async () => {
    await phone('mat'); await notice('n')
    expo.gone = [tok('mat')]
    const broken = new Error(`Failed query: delete ... params: ${tok('mat')}`)
    const spies = [vi.spyOn(getRepo(), 'deletePushDevice').mockRejectedValue(broken), vi.spyOn(getRepo(), 'takeTickets').mockRejectedValue(broken)]
    await deliverPushes()
    for (const s of spies) { expect(s).toHaveBeenCalledOnce(); s.mockRestore() }
    expect(log).toHaveBeenCalledTimes(2)
    // Errors are printed with their message, which JSON.stringify would leave out.
    expect(log.mock.calls.flat().map((x) => (x instanceof Error ? x.message : JSON.stringify(x))).join()).not.toContain('PushToken')
  })
})
