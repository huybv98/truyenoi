import { inArray } from 'drizzle-orm'
import type { Me } from '@truyenoi/api/types'
import { GET as cleanup } from '@/app/api/cron/cleanup/route'
import { POST as reportRoute } from '@/app/api/v1/comments/[id]/report/route'
import { DELETE as unlikeRoute, PUT as likeRoute } from '@/app/api/v1/comments/[id]/like/route'
import { DELETE as unblockRoute, PUT as blockRoute } from '@/app/api/v1/me/blocks/[userId]/route'
import { POST as commentRoute } from '@/app/api/v1/stories/[slug]/comments/route'
import { POST as presignRoute } from '@/app/api/v1/uploads/presign/route'
import { db } from '@/server/db/client'
import { notifications, pushDevices, pushSubscriptions, rateLimits, session } from '@/server/db/schema'
import { getRepo } from '@/server/repo'
import { getChapter } from '@/server/services/chapters'
import { addComment } from '@/server/services/comments'
import { pageNotifications } from '@/server/services/notifications'

// Runs in the per-test rollback transaction, so the session is stubbed instead of signing in through Better Auth.
let viewer: Me | null = null
vi.mock('@/server/session', () => ({ getViewer: async () => viewer }))

const me = (id: string, role: Me['role']): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const U1 = me('u1', 'author') // "Minh An", owns and follows kiem-tam
const KHAC = me('u-khac', 'author') // "Người Khác"
const STORY = 'kiem-tam-id'
const SLUG = 'kiem-tam-van-dao'
const RATE_LIMITED = { error: { code: 'RATE_LIMITED', message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút' } }

const repo = () => getRepo()
const notices = async (userId: string) => (await repo().listNotificationPage(userId, { page: 1, pageSize: 50 })).rows
const draft = async (n: number) => repo().insertChapter({ storyId: STORY, n, title: `Chương thử ${n}`, paragraphs: ['x'], now: new Date().toISOString() })
const title = async () => (await repo().findStoryById(STORY))!.title
const comment = (as: Me, input: { body: string; parentId?: string }) => {
  viewer = as
  return commentRoute(new Request(`http://x/api/v1/stories/${SLUG}/comments`, { method: 'POST', body: JSON.stringify(input) }), { params: Promise.resolve({ slug: SLUG }) })
}

afterEach(() => {
  vi.useRealTimers()
})

it('đăng chương: mỗi người theo dõi nhận đúng một thông báo, chủ truyện thì không', async () => {
  const followers = ['u-khac', 'u-thu-ha']
  for (const u of followers) await repo().setFollowing(u, STORY, true)
  const before = await notices('u1')
  const c = await draft(900)
  await repo().publishChapter(c.id, '2030-01-01T00:00:00.000Z')
  for (const u of followers) {
    const fresh = (await notices(u)).filter((x) => x.kind === 'new_chapter' && x.createdAt === '2030-01-01T00:00:00.000Z')
    expect(fresh).toEqual([{ id: expect.any(String), kind: 'new_chapter', text: `${await title()} vừa có chương 900.`, href: `/truyen/${SLUG}/chuong/900`, read: false, createdAt: '2030-01-01T00:00:00.000Z' }])
  }
  expect(await notices('u1')).toEqual(before)
})

it('đăng lại chương đã đăng không tạo thông báo mới', async () => {
  await repo().setFollowing('u-khac', STORY, true)
  const c = await draft(901)
  await repo().publishChapter(c.id, '2030-01-01T00:00:00.000Z')
  const once = await notices('u-khac')
  await repo().publishChapter(c.id, '2030-01-02T00:00:00.000Z')
  await repo().publishChapter(`${STORY}:1`, '2030-01-02T00:00:00.000Z') // published in the seed
  expect(await notices('u-khac')).toEqual(once)
})

it('trả lời bình luận người khác tạo thông báo reply, tự trả lời mình thì không', async () => {
  const before = (await notices('u-khac')).length
  const root = await addComment(SLUG, 'u-khac', { body: 'Gốc' })
  expect(await notices('u-khac')).toHaveLength(before)
  await addComment(SLUG, 'u-khac', { body: 'Tự trả lời', parentId: root.id })
  expect(await notices('u-khac')).toHaveLength(before)
  await addComment(SLUG, 'u1', { body: 'Trả lời', parentId: root.id })
  const after = await notices('u-khac')
  expect(after).toHaveLength(before + 1)
  expect(after[0]).toMatchObject({ kind: 'reply', text: `Minh An đã trả lời bình luận của bạn ở ${await title()}.`, href: `/truyen/${SLUG}/binh-luan`, read: false })
})

it('pageNotifications mới nhất trước, có total', async () => {
  await repo().setFollowing('u-khac', STORY, true)
  const { total } = await pageNotifications('u-khac')
  const early = await draft(902)
  const late = await draft(903)
  await repo().publishChapter(late.id, '2030-01-02T00:00:00.000Z')
  await repo().publishChapter(early.id, '2030-01-01T00:00:00.000Z')
  const p = await pageNotifications('u-khac')
  expect(p.total).toBe(total + 2)
  expect(p.items.slice(0, 2).map((n) => n.href)).toEqual([`/truyen/${SLUG}/chuong/903`, `/truyen/${SLUG}/chuong/902`])
})

it('đánh dấu đã đọc: một dòng, theo chương <= N, đọc hết; id của người khác thì không đổi', async () => {
  await repo().setFollowing('u-khac', STORY, true)
  for (const n of [904, 905, 906]) await repo().publishChapter((await draft(n)).id, '2030-01-03T00:00:00.000Z')
  const mine = (await notices('u-khac')).filter((x) => x.createdAt === '2030-01-03T00:00:00.000Z')
  expect(await repo().markNotificationRead('u1', mine[0].id)).toBe(false)
  await repo().markChapterNotificationsRead('u-khac', SLUG, 905)
  const after = await notices('u-khac')
  const readOf = (n: number) => after.find((x) => x.href === `/truyen/${SLUG}/chuong/${n}`)!.read
  expect([readOf(904), readOf(905), readOf(906)]).toEqual([true, true, false])
  expect(await repo().markNotificationRead('u-khac', mine[0].id)).toBe(true)
  await repo().markAllNotificationsRead('u-khac')
  expect(await repo().countUnreadNotifications('u-khac')).toBe(0)
})

it('href new_chapter không có số chương: không lỗi, dòng đó giữ chưa đọc', async () => {
  await db().insert(notifications).values([
    { id: 'test-href-story', userId: 'u-khac', kind: 'new_chapter', text: 'x', href: `/truyen/${SLUG}` },
    { id: 'test-href-word', userId: 'u-khac', kind: 'new_chapter', text: 'x', href: `/truyen/${SLUG}/chuong/moi` },
  ])
  await expect(repo().markChapterNotificationsRead('u-khac', SLUG, 999)).resolves.toBeUndefined()
  const rows = await db().select().from(notifications).where(inArray(notifications.id, ['test-href-story', 'test-href-word']))
  expect(rows.map((r) => r.read)).toEqual([false, false])
})

it('đọc chương hai lần thì views tăng 2', async () => {
  const views = async () => (await repo().findStoryById(STORY))!.views
  const before = await views()
  expect(await getChapter(SLUG, 1)).not.toBeNull()
  expect(await getChapter(SLUG, 1)).not.toBeNull()
  expect(await views()).toBe(before + 2)
  // Neither a missing chapter nor an unpublished draft counts.
  await draft(904)
  expect(await getChapter(SLUG, 99_999)).toBeNull()
  expect(await getChapter(SLUG, 904)).toBeNull()
  expect(await views()).toBe(before + 2)
})

it('bình luận thứ 6 trong một phút bị 429, người khác không bị ảnh hưởng, sang phút sau lại được', async () => {
  // Only Date is faked: the pg driver's own timers must keep running.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2030-01-01T00:00:05Z'))
  for (let i = 0; i < 5; i++) expect((await comment(U1, { body: `Lần ${i}` })).status).toBe(201)
  const sixth = await comment(U1, { body: 'Lần 6' })
  expect(sixth.status).toBe(429)
  expect(await sixth.json()).toEqual(RATE_LIMITED)
  expect((await comment(KHAC, { body: 'Người khác' })).status).toBe(201)
  vi.setSystemTime(new Date('2030-01-01T00:01:05Z'))
  expect((await comment(U1, { body: 'Phút sau' })).status).toBe(201)
})

it('báo cáo và presign cũng bị giới hạn theo người dùng', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2030-01-01T00:00:05Z'))
  const windowStart = new Date('2030-01-01T00:00:00Z') // a whole minute and a whole hour
  await db().insert(rateLimits).values([{ key: 'report:u1', windowStart, count: 10 }, { key: 'presign:u1', windowStart, count: 120 }])
  viewer = U1
  const report = await reportRoute(new Request('http://x', { method: 'POST', body: JSON.stringify({ reason: 'spam' }) }), { params: Promise.resolve({ id: 'c1' }) })
  expect(report.status).toBe(429)
  expect(await report.json()).toEqual(RATE_LIMITED)
  const presign = await presignRoute(new Request('http://x', { method: 'POST', body: JSON.stringify({ kind: 'cover', contentType: 'image/webp', sizeBytes: 100 }) }))
  expect(presign.status).toBe(429)
  expect(await presign.json()).toEqual(RATE_LIMITED)
})

it('thích bình luận cũng bị giới hạn theo người dùng, cả thích lẫn bỏ thích', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2030-01-01T00:00:05Z'))
  await db().insert(rateLimits).values({ key: 'like:u1', windowStart: new Date('2030-01-01T00:00:00Z'), count: 60 })
  viewer = U1
  const ctx = { params: Promise.resolve({ id: 'c1' }) }
  for (const r of [await likeRoute(new Request('http://x', { method: 'PUT' }), ctx), await unlikeRoute(new Request('http://x', { method: 'DELETE' }), ctx)]) {
    expect(r.status).toBe(429)
    expect(await r.json()).toEqual(RATE_LIMITED)
  }
  viewer = KHAC
  expect((await likeRoute(new Request('http://x', { method: 'PUT' }), ctx)).status).toBe(200)
})

it('chặn người dùng cũng bị giới hạn theo người dùng: 30 lần mỗi phút, tính cả chặn lẫn bỏ chặn', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2030-01-01T00:00:05Z'))
  await db().insert(rateLimits).values({ key: 'block:u1', windowStart: new Date('2030-01-01T00:00:00Z'), count: 28 })
  viewer = U1
  const ctx = { params: Promise.resolve({ userId: 'u-khac' }) }
  const block = () => blockRoute(new Request('http://x', { method: 'PUT' }), ctx)
  const unblock = () => unblockRoute(new Request('http://x', { method: 'DELETE' }), ctx)
  expect([(await unblock()).status, (await block()).status]).toEqual([204, 204])
  for (const r of [await unblock(), await block()]) {
    expect(r.status).toBe(429)
    expect(await r.json()).toEqual(RATE_LIMITED)
  }
  // The refused unblock changed nothing, and the limit is this user's alone.
  expect(await repo().isBlocked('u-khac', 'u1')).toBe(true)
  viewer = KHAC
  expect((await blockRoute(new Request('http://x', { method: 'PUT' }), { params: Promise.resolve({ userId: 'u-thu-ha' }) })).status).toBe(204)
  viewer = U1
  vi.setSystemTime(new Date('2030-01-01T00:01:05Z'))
  expect((await unblock()).status).toBe(204)
})

it('cron dọn dòng giới hạn tốc độ có cửa sổ đã hết quá một ngày, giữ dòng chưa tới', async () => {
  const ago = (ms: number) => new Date(Date.now() - ms)
  const HOUR = 3600_000
  const keys = ['test:stale', 'test:fresh']
  await db().insert(rateLimits).values([{ key: 'test:stale', windowStart: ago(26 * HOUR), count: 1 }, { key: 'test:fresh', windowStart: ago(24 * HOUR), count: 1 }])
  const r = await cleanup(new Request('http://x/api/cron/cleanup', { headers: { authorization: 'Bearer test-cron' } }))
  expect(r.status).toBe(200)
  const left = await db().select({ key: rateLimits.key }).from(rateLimits).where(inArray(rateLimits.key, keys))
  expect(left.map((x) => x.key)).toEqual(['test:fresh'])
})

it('cron xóa phiên hết hạn quá 30 ngày cùng trình duyệt và điện thoại của phiên, giữ phiên mới hết hạn và phiên còn hạn', async () => {
  const DAY = 86_400_000
  const sessions = { 'test-31': -31, 'test-29': -29, 'test-con-han': 3 }
  for (const [id, days] of Object.entries(sessions)) {
    await db().insert(session).values({ id, token: id, userId: 'u-khac', expiresAt: new Date(Date.now() + days * DAY), ipAddress: '10.0.0.1', userAgent: 'x' })
    const mine = { userId: 'u-khac', sessionId: id, now: new Date().toISOString() }
    await repo().savePushSubscription({ endpoint: id, p256dh: 'p', auth: 'a', ...mine })
    await repo().savePushDevice({ token: id, platform: 'ios', ...mine })
  }
  const r = await cleanup(new Request('http://x/api/cron/cleanup', { headers: { authorization: 'Bearer test-cron' } }))
  expect(r.status).toBe(200)
  const ids = Object.keys(sessions)
  const left = [
    (await db().select({ id: session.id }).from(session).where(inArray(session.id, ids))).map((x) => x.id),
    (await db().select({ id: pushSubscriptions.endpoint }).from(pushSubscriptions).where(inArray(pushSubscriptions.endpoint, ids))).map((x) => x.id),
    (await db().select({ id: pushDevices.token }).from(pushDevices).where(inArray(pushDevices.token, ids))).map((x) => x.id),
  ]
  for (const kept of left) expect(kept.sort()).toEqual(['test-29', 'test-con-han'])
})

it('cron xóa thông báo cũ hơn 90 ngày, giữ thông báo mới hơn', async () => {
  const at = (days: number) => new Date(Date.now() - days * 86_400_000)
  await db().insert(notifications).values([
    { id: 'test-old', userId: 'u-khac', kind: 'system', text: 'cũ', href: '/', createdAt: at(91) },
    { id: 'test-new', userId: 'u-khac', kind: 'system', text: 'mới', href: '/', createdAt: at(89) },
  ])
  const r = await cleanup(new Request('http://x/api/cron/cleanup', { headers: { authorization: 'Bearer test-cron' } }))
  expect(r.status).toBe(200)
  expect((await notices('u-khac')).map((n) => n.id).filter((id) => id.startsWith('test-'))).toEqual(['test-new'])
})
