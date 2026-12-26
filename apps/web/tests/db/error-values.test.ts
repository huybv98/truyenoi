import { once } from 'node:events'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { inspect } from 'node:util'
import * as Sentry from '@sentry/nextjs'
import { DrizzleQueryError, sql } from 'drizzle-orm'
import type { MockInstance } from 'vitest'
import { POST as auth } from '@/app/api/auth/[...all]/route'
import { register } from '@/instrumentation'
import { db } from '@/server/db/client'
import { pushDevices, user } from '@/server/db/schema'
import { json, withRoute } from '@/server/http'

// What a failed query leaves behind: the statement, the code and the message, never the values it ran with. Sentry is the real
// SDK, started as the server starts it, and sends its events to a server of this file.
const SECRET = 'bi-mat-4711@example.com'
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
  const route = withRoute(async (req: Request) => { await req.text(); await fail(); return json({}) })
  // Over HTTP, so that Sentry sees the request and its body as it does in the real server.
  const web = createServer((req, res) => {
    void bodyOf(req).then((body) => route(new Request('http://x/api/v1/x', { method: 'POST', body, headers: { origin: 'http://localhost:3000' } }))).then((r) => { res.statusCode = r.status; res.end() })
  })
  // The page a password is reset on: its address holds a live token.
  const headers = { referer: 'http://localhost:3000/dat-lai-mat-khau?token=ma-4711' }
  const r = await fetch(`http://127.0.0.1:${await listen(web)}/api/v1/x`, { method: 'POST', body: JSON.stringify({ email: SECRET }), headers })
  web.close()
  expect(r.status).toBe(500)
  await Sentry.flush()
  const event = events.find((e) => e.includes('"exception"'))
  for (const out of [logged(), event]) {
    expect(out).toContain('Failed query: ')
    expect(out).not.toContain('4711')
  }
  expect(logged()).toContain(code)
})

it('lỗi vẫn là DrizzleQueryError với mã và tên ràng buộc, để nơi gọi nhận ra nó', async () => {
  const e = await failures[0][2]().catch((x: unknown) => x)
  expect(e).toBeInstanceOf(DrizzleQueryError)
  expect(e).toMatchObject({ params: [], cause: { code: '23505', constraint: 'user_email_unique', message: 'duplicate key value violates unique constraint "user_email_unique"' } })
})

it('Better Auth tự ghi log lỗi của nó: cũng không có email hay mật khẩu', async () => {
  // Postgres refuses the NUL byte, so the insert fails with the email among its values.
  const body = JSON.stringify({ name: 'x\u0000', email: SECRET, password: 'mat-khau-4711' })
  const r = await auth(new Request('http://localhost:3000/api/auth/sign-up/email', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' }, body }))
  expect(r.status).toBeGreaterThanOrEqual(400)
  expect(logged()).toContain('Failed query: ')
  expect(logged()).not.toContain('4711')
})
