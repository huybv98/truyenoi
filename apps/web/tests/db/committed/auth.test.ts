import { eq, inArray } from 'drizzle-orm'
import { POST } from '@/app/api/auth/[...all]/route'
import { getAuth } from '@/server/auth'
import { LINK_BLOCKED_MESSAGE } from '@/server/auth-policy'
import { db } from '@/server/db/client'
import { session, user, verification } from '@/server/db/schema'
import * as mail from '@/server/mail'
import { getRepo } from '@/server/repo'
import { getViewer } from '@/server/session'
import { grantAdmin } from '@/server/services/users'

// Better Auth writes on its own connections, so these tests commit and undo their rows in afterEach.
let cookieHeader = ''
const jar = () => new Map(cookieHeader.split('; ').filter(Boolean).map((c) => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]))
vi.mock('next/headers', () => ({
  headers: async () => new Headers(cookieHeader ? { cookie: cookieHeader } : {}),
  cookies: async () => ({ get: (name: string) => (jar().has(name) ? { value: jar().get(name) } : undefined) }),
}))

const SITE = 'http://localhost:3000'
const created: string[] = []
const newEmail = () => {
  const email = `t-${crypto.randomUUID()}@example.com`
  created.push(email)
  return email
}

const call = (path: string, body: unknown) =>
  POST(new Request(`${SITE}/api/auth${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE }, body: JSON.stringify(body) }))
const cookiesOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
async function signUp(email: string, extra: Record<string, unknown> = {}) {
  const r = await call('/sign-up/email', { name: 'Người Thử', email, password: 'matkhau-cu-1', ...extra })
  expect(r.status).toBe(200)
  return r
}
const userId = async (email: string) => (await db().select({ id: user.id }).from(user).where(eq(user.email, email)))[0].id

// Requests a reset link through the mail hook and uses its token to set a new password.
async function resetPassword(email: string, newPassword: string) {
  const sent = vi.spyOn(mail, 'sendMail').mockResolvedValue()
  try {
    expect((await call('/request-password-reset', { email })).status).toBe(200)
    expect(sent).toHaveBeenCalledOnce()
    const m = sent.mock.calls[0][0]
    expect(m.to).toBe(email)
    const token = /\/api\/auth\/reset-password\/([\w-]+)/.exec(m.text)?.[1]
    expect(token).toBeTruthy()
    expect((await call('/reset-password', { newPassword, token })).status).toBe(200)
  } finally {
    sent.mockRestore()
  }
}

afterEach(async () => {
  cookieHeader = ''
  const ids = created.length ? (await db().select({ id: user.id }).from(user).where(inArray(user.email, created))).map((u) => u.id) : []
  if (ids.length) {
    await db().delete(verification).where(inArray(verification.value, ids))
    await db().delete(user).where(inArray(user.id, ids)) // cascades to session and account
  }
  created.length = 0
  await db().delete(session).where(eq(session.userId, 'u1'))
})

it('đăng ký: vai trò mặc định reader, gửi role: "admin" trong body bị bỏ qua', async () => {
  const email = newEmail()
  await signUp(email, { role: 'admin' })
  expect((await db().select({ role: user.role }).from(user).where(eq(user.email, email)))[0].role).toBe('reader')
})

it('đăng nhập rồi getViewer trả Me { id, name, email, role: "reader" }', async () => {
  const email = newEmail()
  await signUp(email)
  const r = await call('/sign-in/email', { email, password: 'matkhau-cu-1' })
  expect(r.status).toBe(200)
  cookieHeader = cookiesOf(r)
  expect(await getViewer()).toEqual({ id: await userId(email), name: 'Người Thử', email, avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null })
})

it('admin đổi vai trò thì request sau thấy ngay', async () => {
  const email = newEmail()
  cookieHeader = cookiesOf(await signUp(email))
  expect((await getViewer())?.role).toBe('reader')
  await getRepo().updateUser(await userId(email), { role: 'author' })
  expect((await getViewer())?.role).toBe('author')
})

it('quên mật khẩu gửi đúng một mail tới email đó, có liên kết chứa token; đặt lại xong đăng nhập bằng mật khẩu mới, mật khẩu cũ bị từ chối, emailVerified = true, phiên cũ bị thu hồi', async () => {
  const email = newEmail()
  // The sign-up session stands in for a squatter who registered the email first.
  cookieHeader = cookiesOf(await signUp(email))
  expect(await getViewer()).not.toBeNull()
  await resetPassword(email, 'matkhau-moi-1')
  expect(await getViewer()).toBeNull()
  expect((await call('/sign-in/email', { email, password: 'matkhau-moi-1' })).status).toBe(200)
  expect((await call('/sign-in/email', { email, password: 'matkhau-cu-1' })).status).toBe(401)
  expect((await db().select({ v: user.emailVerified }).from(user).where(eq(user.email, email)))[0].v).toBe(true)
})

// The answer to a wrong password, as far as a caller can tell the two apart.
const refusal = async (r: Response) => ({ status: r.status, headers: [...r.headers.keys()], body: await r.json() })

it('đăng nhập bằng mật khẩu cũ đang dở lúc chủ đặt lại mật khẩu: bị từ chối y như sai mật khẩu, không còn phiên', async () => {
  const email = newEmail()
  await signUp(email)
  const { password } = await getAuth().$context
  const { verify } = password
  const spy = vi.spyOn(password, 'verify').mockImplementationOnce(async (input) => {
    const right = await verify(input)
    await resetPassword(email, 'matkhau-moi-1')
    return right
  })
  const late = await call('/sign-in/email', { email, password: 'matkhau-cu-1', callbackURL: '/' })
  spy.mockRestore()
  expect(late.headers.getSetCookie()).toEqual([])
  expect(await refusal(late)).toEqual(await refusal(await call('/sign-in/email', { email, password: 'sai-mat-khau', callbackURL: '/' })))
  expect(late.status).toBe(401)
  expect(await db().select().from(session).where(eq(session.userId, await userId(email)))).toEqual([])
  expect((await call('/sign-in/email', { email, password: 'matkhau-moi-1' })).status).toBe(200)
})

it('tài khoản đã xác nhận: phiên mở bằng mật khẩu cũ sau khi Better Auth dọn phiên mà trước khi đổi mật khẩu cũng mất', async () => {
  const email = newEmail()
  await signUp(email)
  await db().update(user).set({ emailVerified: true }).where(eq(user.email, email))
  const { internalAdapter } = await getAuth().$context
  const { updatePassword } = internalAdapter
  let late: Response | undefined
  const spy = vi.spyOn(internalAdapter, 'updatePassword').mockImplementationOnce(async (...args) => {
    late = await call('/sign-in/email', { email, password: 'matkhau-cu-1' })
    return updatePassword(...args)
  })
  await resetPassword(email, 'matkhau-moi-1')
  spy.mockRestore()
  expect(late?.status).toBe(200)
  expect(await db().select().from(session).where(eq(session.userId, await userId(email)))).toEqual([])
})

it('đổi mật khẩu và sửa hồ sơ qua Better Auth đều tắt: 404, không đổi gì', async () => {
  const email = newEmail()
  const cookie = cookiesOf(await signUp(email))
  for (const [path, body] of [
    ['/change-password', { currentPassword: 'matkhau-cu-1', newPassword: 'matkhau-gian-1' }],
    ['/update-user', { name: 'x'.repeat(5000), image: 'https://evil.example/a.png' }],
  ] as const) {
    const r = await POST(new Request(`${SITE}/api/auth${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE, cookie }, body: JSON.stringify(body) }))
    expect([path, r.status]).toEqual([path, 404])
  }
  expect((await call('/sign-in/email', { email, password: 'matkhau-cu-1' })).status).toBe(200)
  expect((await db().select({ name: user.name, image: user.image }).from(user).where(eq(user.email, email)))[0]).toEqual({ name: 'Người Thử', image: null })
})

it.each([
  ['quá dài thì cắt', 'x'.repeat(5000), 'x'.repeat(50)],
  ['có ký tự ẩn thì bỏ', 'Lê\u0000 \u202eHoa', 'Lê Hoa'],
  ['quá ngắn thì dùng tên chung', ' A ', 'Bạn đọc'],
])('đăng ký bằng email: tên %s; ảnh gửi kèm không được lưu', async (_, name, want) => {
  const email = newEmail()
  await signUp(email, { name, image: 'https://evil.example/a.png' })
  expect((await db().select({ name: user.name, image: user.image }).from(user).where(eq(user.email, email)))[0]).toEqual({ name: want, image: null })
})

it('nối Google: email chưa xác nhận thì bị chặn kèm lời nhắn, đặt lại mật khẩu xong thì nối được', async () => {
  const email = newEmail()
  await signUp(email)
  const id = await userId(email)
  const { internalAdapter } = await getAuth().$context
  await expect(internalAdapter.linkAccount({ userId: id, providerId: 'google', accountId: `g-${id}` })).rejects.toMatchObject({ message: LINK_BLOCKED_MESSAGE })
  await resetPassword(email, 'matkhau-moi-1')
  expect(await internalAdapter.linkAccount({ userId: id, providerId: 'google', accountId: `g-${id}` })).toMatchObject({ providerId: 'google', userId: id })
})

it('không có khóa Google, Apple: đăng nhập bằng idToken trả 404 PROVIDER_NOT_FOUND', async () => {
  for (const provider of ['google', 'apple']) {
    const r = await call('/sign-in/social', { provider, idToken: { token: 'a.b.c' } })
    expect({ status: r.status, code: ((await r.json()) as { code: string }).code }).toEqual({ status: 404, code: 'PROVIDER_NOT_FOUND' })
  }
})

it('getViewer bỏ qua cookie mock_role khi MOCK=0', async () => {
  cookieHeader = 'mock_role=admin'
  expect(await getViewer()).toBeNull()
})

it('tài khoản seed minhan@example.com đăng nhập được bằng matkhau-dev', async () => {
  const r = await call('/sign-in/email', { email: 'minhan@example.com', password: 'matkhau-dev' })
  expect(r.status).toBe(200)
  cookieHeader = cookiesOf(r)
  expect(await getViewer()).toMatchObject({ id: 'u1', email: 'minhan@example.com', role: 'author' })
})

it('grantAdmin đổi vai trò thành admin, email lạ thì NOT_FOUND', async () => {
  const email = newEmail()
  await signUp(email)
  expect(await grantAdmin(email)).toEqual({ id: await userId(email), name: 'Người Thử', email, role: 'admin', imageQuotaBytes: null, audioQuotaBytes: null, mutedUntil: null, bannedAt: null })
  await expect(grantAdmin(newEmail())).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 })
})
it('grantAdmin với tài khoản đang bị khóa: vẫn đổi vai trò, cảnh báo và không mở khóa', async () => {
  const email = newEmail()
  await signUp(email)
  await getRepo().banUser(await userId(email), new Date().toISOString())
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(await grantAdmin(email)).toMatchObject({ role: 'admin', bannedAt: expect.any(String) })
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('banned'))
  warn.mockRestore()
})
