import { eq, inArray } from 'drizzle-orm'
import { Client } from 'pg'
import { POST } from '@/app/api/auth/[...all]/route'
import { getAuth } from '@/server/auth'
import { db } from '@/server/db/client'
import { pushDevices, session, user, userReports, verification } from '@/server/db/schema'
import * as mail from '@/server/mail'
import { getRepo } from '@/server/repo'
import { getViewer } from '@/server/session'
import { waitForLockWaiters } from './lock-waiters'

// Better Auth writes on its own connections, so these tests commit and undo their rows in afterEach.
let cookieHeader = ''
vi.mock('next/headers', () => ({
  headers: async () => new Headers(cookieHeader ? { cookie: cookieHeader } : {}),
  cookies: async () => ({ get: () => undefined }),
}))

const SITE = 'http://localhost:3000'
const PASSWORD = 'matkhau-cu-1'
const BANNED = { status: 403, code: 'ACCOUNT_BANNED', message: 'Tài khoản này đã bị khóa do vi phạm quy định. Nếu cho là nhầm lẫn, hãy liên hệ quản trị viên.' }
const created: string[] = []
let blocker: Client

const call = (path: string, body: unknown) =>
  POST(new Request(`${SITE}/api/auth${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE }, body: JSON.stringify(body) }))
const cookiesOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
const signIn = (email: string, password = PASSWORD) => call('/sign-in/email', { email, password })
const answer = async (r: Response) => ({ status: r.status, ...((await r.json()) as { code?: string; message?: string }) })
async function person() {
  const email = `ban-${crypto.randomUUID()}@example.com`
  created.push(email)
  const r = await call('/sign-up/email', { name: 'Người Thử', email, password: PASSWORD })
  expect(r.status).toBe(200)
  const [{ id }] = await db().select({ id: user.id }).from(user).where(eq(user.email, email))
  return { id, email, cookie: cookiesOf(r) }
}
const sessionsOf = (id: string) => db().select({ id: session.id }).from(session).where(eq(session.userId, id))
const ban = (id: string) => getRepo().banUser(id, new Date().toISOString())
const report = (id: string) => getRepo().insertUserReport({ reportedId: id, userId: 'u-lam-nhi', reason: 'spam', note: null, createdAt: new Date().toISOString() })

beforeEach(async () => {
  blocker = new Client({ connectionString: process.env.DATABASE_URL })
  await blocker.connect()
})
afterEach(async () => {
  cookieHeader = ''
  vi.restoreAllMocks()
  await blocker.query('rollback')
  await blocker.end()
  const ids = (await db().select({ id: user.id }).from(user).where(inArray(user.email, created))).map((u) => u.id)
  await db().delete(verification).where(inArray(verification.value, ids))
  await db().delete(user).where(inArray(user.id, ids)) // cascades to session, account and reports
  created.length = 0
})

it('khóa: mất mọi phiên cùng đăng ký thông báo đẩy và báo cáo đang mở, người khác không bị đụng tới; mở khóa thì vào lại được', async () => {
  const [a, b] = [await person(), await person()]
  await signIn(a.email)
  expect(await sessionsOf(a.id)).toHaveLength(2)
  for (const p of [a, b]) {
    const [s] = await sessionsOf(p.id)
    await db().insert(pushDevices).values({ token: `ExponentPushToken[${p.id}]`, userId: p.id, sessionId: s.id, platform: 'ios' })
    await report(p.id)
  }
  cookieHeader = a.cookie
  expect(await getViewer()).toMatchObject({ id: a.id })

  expect(await ban(a.id)).toBe(true)

  expect(await getViewer()).toBeNull()
  const left = async (id: string) => [
    (await sessionsOf(id)).length,
    (await db().select().from(pushDevices).where(eq(pushDevices.userId, id))).length,
    (await db().select().from(userReports).where(eq(userReports.reportedId, id))).length,
  ]
  expect(await left(a.id)).toEqual([0, 0, 0])
  expect(await left(b.id)).toEqual([1, 1, 1])
  expect((await signIn(b.email)).status).toBe(200)

  await getRepo().updateUser(a.id, { bannedAt: null })
  cookieHeader = cookiesOf(await signIn(a.email))
  expect(await getViewer()).toMatchObject({ id: a.id })
})

it('đăng nhập bằng mật khẩu khi bị khóa: 403 kèm câu báo, không cookie, không phiên; gõ sai mật khẩu thì như người lạ', async () => {
  const p = await person()
  const wrong = async () => answer(await signIn(p.email, 'sai-mat-khau'))
  const before = await wrong()
  await ban(p.id)
  const r = await signIn(p.email)
  expect(r.headers.getSetCookie()).toEqual([])
  expect(await answer(r)).toEqual(BANNED)
  expect(await sessionsOf(p.id)).toEqual([])
  expect(await wrong()).toEqual(before)
  expect(before).toMatchObject({ status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' })
  // Signing up again with that email says no more than before either.
  expect(await answer(await call('/sign-up/email', { name: 'Người Thử', email: p.email, password: PASSWORD }))).toMatchObject({ status: 422, code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' })
})

it('đặt lại mật khẩu khi bị khóa: không mở khóa, mật khẩu mới cũng không vào được', async () => {
  const p = await person()
  await ban(p.id)
  const sent = vi.spyOn(mail, 'sendMail').mockResolvedValue()
  expect((await call('/request-password-reset', { email: p.email })).status).toBe(200)
  const token = /\/reset-password\/([\w-]+)/.exec(sent.mock.calls[0][0].text)![1]
  const reset = await call('/reset-password', { newPassword: 'matkhau-moi-1', token })
  expect(reset.status).toBe(200)
  expect(reset.headers.getSetCookie()).toEqual([])
  expect(await answer(await signIn(p.email, 'matkhau-moi-1'))).toEqual(BANNED)
  expect((await getRepo().findUser(p.id))!.bannedAt).not.toBeNull()
  expect(await sessionsOf(p.id)).toEqual([])
})

it('được đặt làm quản trị viên đúng lúc bị khóa: việc khóa bị từ chối, phiên còn nguyên', async () => {
  const p = await person()
  await blocker.query('begin')
  await blocker.query(`update "user" set role = 'admin' where id = $1`, [p.id])
  const done = ban(p.id).catch((e: unknown) => e)
  await waitForLockWaiters(1)
  await blocker.query('commit')
  expect(await done).toMatchObject({ status: 409, message: 'Hãy hạ vai trò quản trị viên trước khi khóa' })
  expect((await getRepo().findUser(p.id))!.bannedAt).toBeNull()
  expect(await sessionsOf(p.id)).toHaveLength(1)
})

it('hai quản trị viên cùng khóa một người: cả hai xong, một mốc thời gian', async () => {
  const p = await person()
  expect(await Promise.all([ban(p.id), ban(p.id)])).toEqual([true, true])
  expect(await sessionsOf(p.id)).toEqual([])
})

describe('đăng nhập đang chạy đúng lúc bị khóa', () => {
  // Runs `meanwhile` after the sign-in was let through and before its session is stored.
  async function beforeSessionIsStored(meanwhile: () => Promise<unknown>) {
    const { adapter } = await getAuth().$context
    const create = adapter.create.bind(adapter)
    let ran = 0
    vi.spyOn(adapter, 'create').mockImplementation((async (input: Parameters<typeof create>[0]) => {
      if (input.model === 'session' && ran++ === 0) await meanwhile()
      return create(input)
    }) as typeof adapter.create)
    return () => ran
  }

  it('khóa xong trước khi phiên được ghi: bị từ chối, phiên đó không còn', async () => {
    const p = await person()
    const ran = await beforeSessionIsStored(() => ban(p.id))
    const r = await signIn(p.email)
    expect(ran()).toBe(1)
    expect(r.headers.getSetCookie()).toEqual([])
    expect(await answer(r)).toEqual(BANNED)
    expect(await sessionsOf(p.id)).toEqual([])
  })

  it('phiên được ghi khi việc khóa đã xóa phiên mà chưa xong: đợi nó xong rồi từ chối', async () => {
    const p = await person()
    await report(p.id)
    // Holds the ban at its last step, after it has ended the sessions.
    await blocker.query('begin')
    await blocker.query('select 1 from user_reports where reported_id = $1 for update', [p.id])
    let banning: Promise<unknown> | undefined
    await beforeSessionIsStored(async () => { banning = ban(p.id); await waitForLockWaiters(1) })
    const late = signIn(p.email)
    await waitForLockWaiters(2)
    await blocker.query('commit')
    expect(await banning).toBe(true)
    expect(await answer(await late)).toEqual(BANNED)
    expect(await sessionsOf(p.id)).toEqual([])
  })
})
