// @vitest-environment node
import type { ServerEnv } from '@/server/env'

const env = vi.hoisted(() => ({ cloudflare: undefined as ServerEnv['cloudflare'], reads: 0 }))
vi.mock('@/server/env', () => ({ serverEnv: () => { env.reads++; return env } }))

const CF = { accountId: 'acc', apiToken: 'tok', workerName: 'media' }
const reply = (requests: number) => Response.json({ data: { viewer: { accounts: [{ workersInvocationsAdaptive: [{ sum: { requests } }] }] } }, errors: null })
const fetchMock = vi.fn<typeof fetch>()

// A fresh module each test: the 5-minute cache lives in module state.
const load = async () => (await import('@/server/cloudflare')).workerRequestsToday

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  env.cloudflare = CF
  env.reads = 0
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('nạp module không đọc env và không gọi mạng', async () => {
  await load()
  expect(env.reads).toBe(0)
  expect(fetchMock).not.toHaveBeenCalled()
})

it('không cấu hình thì 0 và không gọi mạng', async () => {
  env.cloudflare = undefined
  expect(await (await load())()).toBe(0)
  expect(fetchMock).not.toHaveBeenCalled()
})

it('đọc tổng requests từ GraphQL', async () => {
  vi.useFakeTimers({ now: new Date('2026-12-12T15:30:00.000Z'), toFake: ['Date'] })
  fetchMock.mockResolvedValueOnce(reply(4321))
  expect(await (await load())()).toBe(4321)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('https://api.cloudflare.com/client/v4/graphql')
  expect(init?.method).toBe('POST')
  expect(new Headers(init?.headers).get('authorization')).toBe('Bearer tok')
  const body = JSON.parse(String(init?.body)) as { query: string; variables: Record<string, string> }
  expect(body.query).toContain('workersInvocationsAdaptive')
  expect(body.query).toContain('sum { requests }')
  // The UTC day so far, for this account's media Worker.
  expect(body.variables).toEqual({ accountTag: 'acc', scriptName: 'media', start: '2026-12-12T00:00:00.000Z', end: '2026-12-12T15:30:00.000Z' })
})

it('cộng mọi dòng trả về', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ data: { viewer: { accounts: [{ workersInvocationsAdaptive: [{ sum: { requests: 10 } }, { sum: { requests: 5 } }] }] } } }))
  expect(await (await load())()).toBe(15)
})

it('nhớ 5 phút', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  fetchMock.mockImplementation(async () => reply(7))
  const workerRequestsToday = await load()
  expect(await workerRequestsToday()).toBe(7)
  expect(await workerRequestsToday()).toBe(7)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(5 * 60_000)
  await workerRequestsToday()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('lỗi mạng hoặc sai dạng thì 0 và ghi log', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'))
  expect(await (await load())()).toBe(0)
  vi.resetModules()
  // A GraphQL error comes back as 200 with data null.
  fetchMock.mockResolvedValueOnce(Response.json({ data: null, errors: [{ message: 'not authorized' }] }))
  expect(await (await load())()).toBe(0)
  vi.resetModules()
  fetchMock.mockResolvedValueOnce(new Response('bad gateway', { status: 502 }))
  expect(await (await load())()).toBe(0)
  expect(log).toHaveBeenCalledTimes(3)
  log.mockRestore()
})

it('lỗi sau một lần đo tốt thì giữ số đo gần nhất, không về 0', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.useFakeTimers({ toFake: ['Date'] })
  fetchMock.mockResolvedValueOnce(reply(9))
  const workerRequestsToday = await load()
  expect(await workerRequestsToday()).toBe(9)
  vi.advanceTimersByTime(5 * 60_000)
  fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'))
  expect(await workerRequestsToday()).toBe(9)
  // The failure starts a new 5-minute wait before the next try.
  expect(await workerRequestsToday()).toBe(9)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(log).toHaveBeenCalledTimes(1)
  log.mockRestore()
})

it('số đo của ngày UTC trước không dùng lại: qua nửa đêm thì đo lại, lỗi thì 0', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.useFakeTimers({ now: new Date('2026-12-12T23:58:00.000Z'), toFake: ['Date'] })
  fetchMock.mockResolvedValueOnce(reply(95_000))
  const workerRequestsToday = await load()
  expect(await workerRequestsToday()).toBe(95_000)
  // Inside the 5-minute cache, but the Worker's daily limit has reset.
  vi.setSystemTime(new Date('2026-12-13T00:01:00.000Z'))
  fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'))
  expect(await workerRequestsToday()).toBe(0)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  log.mockRestore()
})
