import { once } from 'node:events'
import { createServer, get, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { inspect } from 'node:util'
import * as Sentry from '@sentry/nextjs'
import { DrizzleQueryError, sql } from 'drizzle-orm'
import { Client } from 'pg'
import type { MockInstance } from 'vitest'
import { POST as auth } from '@/app/api/auth/[...all]/route'
import { register } from '@/instrumentation'
import { getAuth } from '@/server/auth'
import { db } from '@/server/db/client'
import { pushDevices, user } from '@/server/db/schema'
import { json, withRoute } from '@/server/http'
import { sendMail } from '@/server/mail'

// What a failed query leaves behind: the statement, the code and the message, never the values it ran with. Sentry is the real
// SDK, started as the server starts it, and sends its events to a server of this file.
const SECRET = 'bi-mat-4711@example.com'
const IP = '203.0.113.7'
// Up here, because Sentry sends the lines of code around the one that failed.
const PUSH = '/gui/dia-chi-4711'
const RESET = 'http://localhost:3000/dat-lai-mat-khau?token=ma-4711'
// Every other value that must stay here ends in -4711, so a failure lists the ones that got out.
const leaks = (out: string | undefined) => [...new Set(out?.match(/[\w-]+-4711|203\.0\.113\.7/g))]
let events: string[] = []
let sentry: Server
let log: MockInstance<typeof console.error>
const logged = () => log.mock.calls.map((args) => args.map((x) => (typeof x === 'string' ? x : inspect(x, { depth: 10 }))).join(' ')).join('\n')

// By 'data' events, as Next reads it: only then does Sentry see the body.
const bodyOf = (req: IncomingMessage) => new Promise<string>((resolve) => { let s = ''; req.on('data', (part: Buffer) => { s += part.toString() }).on('end', () => { resolve(s) }) })
const listen = async (s: Server) => { s.listen(0, '127.0.0.1'); await once(s, 'listening'); return (s.address() as AddressInfo).port }

beforeAll(async () => {
  sentry = createServer((req, res) => { void bodyOf(req).then((s) => { events.push(s); res.end('{}') }) })
  vi.stubEnv('NEXT_RUNTIME', 'nodejs')
  vi.stubEnv('SENTRY_DSN', `http://khoa@127.0.0.1:${await listen(sentry)}/1`)
  register()
})
afterAll(async () => { await Sentry.close(); sentry.close(); vi.unstubAllEnvs() })
beforeEach(() => { events = []; log = vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { log.mockRestore() })

const failures: [string, string, () => Promise<unknown>][] = [
  // Postgres repeats the value in its detail.
  ['trùng khóa', '23505', async () => {
    for (const id of ['loi-1', 'loi-2']) await db().insert(user).values({ id, name: 'x', email: SECRET })
  }],
  // In its message.
  ['sai kiểu', '22P02', () => db().execute(sql`select ${SECRET}::int`)],
  // In the lines about where it stopped.
  ['JSON hỏng', '22P02', () => db().execute(sql`select ${`{"email": "${SECRET}" x}`}::json`)],
  // Only in the parameters.
  ['khóa ngoại', '23503', () => db().insert(pushDevices).values({ token: SECRET, userId: 'khong-co', sessionId: 'khong-co', platform: 'ios' })],
]
it.each(failures)('route lỗi vì truy vấn hỏng (%s): log và Sentry giữ câu lệnh và mã, không giữ giá trị', async (_, code, fail) => {
  const route = withRoute(async (req: Request) => {
    await req.text()
    // As web-push does; whoever knows the path of a push address can send to it.
    const [push] = await once(get(origin + PUSH), 'response') as [IncomingMessage]
    push.resume()
    await fail()
    return json({})
  })
  // Over HTTP, so that Sentry sees the request and its body as it does in the real server.
  const web = createServer((req, res) => {
    if (req.url === PUSH) { res.end(); return }
    void bodyOf(req).then((body) => route(new Request('http://x/api/v1/x', { method: 'POST', body, headers: { origin: 'http://localhost:3000' } }))).then((r) => { res.statusCode = r.status; res.end() })
  })
  const origin = `http://127.0.0.1:${await listen(web)}`
  const headers = {
    // The page a password is reset on: its address holds a live token.
    referer: 'http://localhost:3000/dat-lai-mat-khau?token=ma-4711&q=trang-truoc-4711',
    'x-forwarded-for': IP,
    'cf-connecting-ip': IP,
    // Hosts tell more about a reader than the SDK knows of.
    'x-vercel-ip-city': 'thanh-pho-4711',
  }
  const r = await fetch(`${origin}/api/v1/x?q=tim-4711@example.com`, { method: 'POST', body: JSON.stringify({ email: SECRET }), headers })
  web.close()
  expect(r.status).toBe(500)
  await Sentry.flush()
  const event = events.find((e) => e.includes('"exception"'))
  for (const out of [logged(), event]) {
    expect(out).toContain('Failed query: ')
    expect(leaks(out)).toEqual([])
  }
  expect(logged()).toContain(code)
  // What is left still tells where it went wrong.
  for (const kept of [`"url":"${origin}/api/v1/x"`, '"referer":"http://localhost:3000/dat-lai-mat-khau"', `"url":"${origin}"`]) expect(event).toContain(kept)
})

it('chưa có SMTP nên thư được ghi ra console: lỗi xảy ra sau đó không mang theo địa chỉ và đường dẫn trong thư', async () => {
  await sendMail({ to: SECRET, subject: 'Đặt lại mật khẩu', text: RESET })
  Sentry.captureException(new Error('hong sau khi gui thu'))
  await Sentry.flush()
  const event = events.find((e) => e.includes('"exception"'))
  expect(event).toContain('hong sau khi gui thu')
  expect(leaks(event)).toEqual([])
})

it('lỗi vẫn là DrizzleQueryError với mã và tên ràng buộc, để nơi gọi nhận ra nó', async () => {
  const e = await failures[0][2]().catch((x: unknown) => x)
  expect(e).toBeInstanceOf(DrizzleQueryError)
  expect(e).toMatchObject({ params: [], cause: { code: '23505', constraint: 'user_email_unique', message: 'duplicate key value violates unique constraint "user_email_unique"' } })
})

it('khóa chéo: giữ dòng Postgres nói ai chờ ai, vì ở đó không có giá trị nào', async () => {
  const other = new Client({ connectionString: process.env.DATABASE_URL })
  await other.connect()
  try {
    // Postgres ends the side that looks first.
    await db().execute(sql`set local deadlock_timeout = '200ms'`)
    await db().execute(sql`select pg_advisory_xact_lock(4711)`)
    await other.query('begin')
    await other.query('select pg_advisory_xact_lock(4712)')
    // Never answered: the connection closes below.
    other.query('select pg_advisory_xact_lock(4711)').catch(() => {})
    const e = await db().execute(sql`select pg_advisory_xact_lock(4712)`).catch((x: unknown) => x)
    expect(e).toMatchObject({ cause: { code: '40P01', detail: expect.stringMatching(/^Process \d+ waits for /) } })
  } finally { await other.end() }
})

it('Better Auth tự ghi log lỗi của nó: cũng không có email hay mật khẩu', async () => {
  // As when two people sign up with one email at once: the check finds nobody, then the insert fails over the seeded account.
  const email = 'minhan@example.com'
  const spy = vi.spyOn((await getAuth().$context).internalAdapter, 'findUserByEmail').mockResolvedValueOnce(null)
  const body = JSON.stringify({ name: 'Người Thử', email, password: 'mat-khau-4711' })
  const r = await auth(new Request('http://localhost:3000/api/auth/sign-up/email', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' }, body }))
  spy.mockRestore()
  expect(r.status).toBeGreaterThanOrEqual(400)
  expect(logged()).toContain('Failed query: ')
  expect(leaks(logged())).toEqual([])
  expect(logged()).not.toContain(email)
})
