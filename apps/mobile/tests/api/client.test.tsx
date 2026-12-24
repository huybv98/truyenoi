import { AN, BINH, count, hold, json, offline, on, online, renewals, requests, session, stored, storedCookie, unauthenticated } from '../server'
import { ApiClientError } from '@truyenoi/api/client'
import { meSchema, tagListSchema } from '@truyenoi/api/schemas'
import * as SecureStore from 'expo-secure-store'
import { currentSession, onSignOut, renewSession, signIn, signOut } from '@/api/auth'
import { api } from '@/api/client'
import { qk } from '@/api/queries'

const me = () => api('/api/v1/me', meSchema)
const cookies = (route: string) => requests.filter((r) => r.route === route).map((r) => r.cookie)
const COOKIE = 'better-auth.session_token'
/** Lets every answer that is ready be handled. */
const settle = () => new Promise<void>((resolve) => { setImmediate(resolve) })
const list = (path: string, init?: RequestInit) => api(path, tagListSchema, init)
const ofAn = [{ slug: 'x', name: 'truyện của An' }]

let undo: (() => void)[] = []
const listen = (cb: () => void) => { undo.push(onSignOut(cb)) }
afterEach(() => { undo.forEach((off) => off()); undo = [] })

describe('gửi request', () => {
  it('api gửi Cookie từ SecureStore và credentials omit, URL ghép EXPO_PUBLIC_API_URL', async () => {
    await stored('minhan')
    await expect(me()).resolves.toEqual(AN)
    expect(requests).toMatchObject([{ url: 'http://localhost:3000/api/v1/me', cookie: `${COOKIE}=minhan`, credentials: 'omit' }])
  })

  it('SecureStore đọc hỏng: request vẫn đi, lỗi tới người gọi vẫn là ApiClientError', async () => {
    await stored('minhan')
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('keystore'))
    await expect(me()).rejects.toMatchObject({ name: 'ApiClientError', status: 401, code: 'UNAUTHENTICATED' })
    // The stored session was not at fault, so it stays.
    await expect(me()).resolves.toEqual(AN)
  })
})

describe('server nhận kết nối rồi im', () => {
  // Ended by hand: Node's own version does not run on setTimeout.
  const limits: { ms: number; end(): void }[] = []
  // All of them: the auth client's last call of the test before may have one too.
  const expire = () => limits.forEach((limit) => limit.end())
  beforeEach(async () => {
    limits.length = 0
    jest.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController()
      limits.push({ ms, end: () => controller.abort() })
      return controller.signal
    })
    await stored('minhan')
  })
  afterEach(() => jest.restoreAllMocks())
  const silent = () => jest.mocked(fetch).mockImplementation((_, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
  }))

  it('mọi lời gọi hết giờ sau 15 giây', async () => {
    silent()
    const call = me()
    await settle()
    expect(new Set(limits.map((limit) => limit.ms))).toEqual(new Set([15_000]))
    expire()
    await expect(call).rejects.toMatchObject({ name: 'ApiClientError', status: 0, code: 'TIMEOUT' })
  })

  it('thân phản hồi không tới cũng hết giờ', async () => {
    jest.mocked(fetch).mockImplementation(async (_, init) => {
      const body = () => new Promise<never>((_resolve, reject) => { init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))) })
      return Object.assign(json({}), { json: body })
    })
    const call = me()
    await settle()
    expire()
    await expect(call).rejects.toMatchObject({ code: 'TIMEOUT' })
  })

  it('React Query gửi kèm signal của nó: vẫn có hạn, và hết giờ thì báo lỗi ngay, không thử lại', async () => {
    silent()
    const query = currentSession().queries.fetchQuery({ queryKey: ['x'], queryFn: ({ signal }) => list('/api/v1/x', { signal }) })
    const failed = expect(query).rejects.toMatchObject({ code: 'TIMEOUT' })
    await settle()
    expire()
    await failed
    expect(jest.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith('/api/v1/x'))).toHaveLength(1)
  })

  it('người gọi tự hủy: request dừng ngay, không phải lỗi hết giờ', async () => {
    silent()
    const caller = new AbortController()
    const call = list('/api/v1/x', { signal: caller.signal })
    await settle()
    caller.abort()
    await expect(call).rejects.toMatchObject({ code: 'NETWORK' })
  })
})

it('SecureStore ghi hỏng: vẫn dùng được phiên tới khi đóng app', async () => {
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keystore'))
  expect(await signIn('minhan@example.com', 'mat-khau')).toBeNull()
  await expect(me()).resolves.toEqual(AN)
})

describe('phiên bị server từ chối (401)', () => {
  it('xóa phiên và cache, gọi onSignOut; hai 401 cùng lúc chỉ xử lý một lần', async () => {
    await stored('minhan')
    await me()
    const before = currentSession()
    before.queries.setQueryData(qk.library, ofAn)
    const ended = jest.fn()
    listen(ended)
    on('GET /api/v1/me', unauthenticated)

    const both = await Promise.allSettled([me(), me()])
    expect(both.map((r) => r.status === 'rejected' && (r.reason as ApiClientError).status)).toEqual([401, 401])
    expect(ended).toHaveBeenCalledTimes(1)
    expect(before.queries.getQueryData(qk.library)).toBeUndefined()
    expect(currentSession().queries.getQueryData(qk.library)).toBeUndefined()
    await settle()
    expect(await storedCookie()).toBeNull()
  })

  it('một listener lỗi không chặn listener khác, không che ApiClientError 401', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {})
    await stored('minhan')
    await me()
    const broken = new Error('listener')
    const after = jest.fn()
    listen(() => { throw broken })
    listen(after)
    on('GET /api/v1/me', unauthenticated)
    await expect(me()).rejects.toMatchObject({ name: 'ApiClientError', status: 401, code: 'UNAUTHENTICATED' })
    expect(after).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith(broken)
    log.mockRestore()
  })

  it('listener gọi api lúc đăng xuất thì không lặp vô hạn', async () => {
    await stored('minhan')
    await me()
    const flush = jest.fn(() => void me().catch(() => {}))
    listen(flush)
    await signOut()
    await settle()
    expect(flush).toHaveBeenCalledTimes(1)
  })
})

describe('phiên cũ không chạm vào phiên sau', () => {
  /** An signs out and Bình signs in on the same phone. */
  const change = async () => {
    await signOut()
    expect(await signIn('binh@example.com', 'mat-khau')).toBeNull()
  }
  const isBinh = async () => {
    await settle()
    expect(await storedCookie()).toContain('"binh"')
    await expect(me()).resolves.toEqual(BINH)
  }

  it('401 của request gửi trước khi đăng xuất, về sau khi người khác đã đăng nhập: người mới vẫn trong phiên', async () => {
    await stored('minhan')
    const late = hold('GET /api/v1/library')
    const old = list('/api/v1/library')
    await settle()
    await change()
    const ended = jest.fn()
    listen(ended)
    late(unauthenticated())
    await expect(old).rejects.toMatchObject({ status: 401 })
    expect(ended).not.toHaveBeenCalled()
    await isBinh()
  })

  it('trả lời muộn của tài khoản cũ không vào cache của tài khoản mới, kể cả khi hoàn tác sau lỗi', async () => {
    await stored('minhan')
    await me()
    const { queries } = currentSession()
    const library = hold('GET /api/v1/library')
    const query = queries.fetchQuery({ queryKey: qk.library, queryFn: () => list('/api/v1/library') }).catch(() => 'cancelled')
    const direct = list('/api/v1/library')
    // An optimistic change that puts the old data back when the request fails.
    const rollback = jest.fn(() => queries.setQueryData(qk.library, ofAn))
    const byHand = list('/api/v1/library').catch(() => queries.setQueryData(qk.library, ofAn))
    const mutation = queries.getMutationCache().build(queries, { mutationFn: () => list('/api/v1/library'), onError: rollback }).execute(undefined)
    await settle()
    await change()
    library(json(ofAn))

    await expect(direct).rejects.toMatchObject({ code: 'SESSION_ENDED' })
    await expect(mutation).rejects.toBeDefined()
    await Promise.all([query, byHand])
    expect(rollback).not.toHaveBeenCalled()
    expect(currentSession().queries.getQueryCache().getAll()).toEqual([])
    queries.clear()
    await isBinh()
  })

  it('PUT tiến độ đang chờ của tài khoản cũ không được gửi bằng phiên mới', async () => {
    await stored('minhan')
    await me()
    on('PUT /api/v1/me/progress', () => json({}, 503))
    const put = () => list('/api/v1/me/progress', { method: 'PUT', body: '{}' })

    // One waits between two tries, one waits for its timer, one is still reading the cookie.
    const { queries } = currentSession()
    const retried = queries.getMutationCache().build(queries, { mutationFn: put, retry: 3, retryDelay: 20 }).execute(undefined).catch(() => {})
    const timer = setTimeout(() => void put(), 20)
    listen(() => clearTimeout(timer))
    await settle()
    const reading = put()
    await Promise.all([signOut(), expect(reading).rejects.toBeInstanceOf(ApiClientError)])
    await signIn('binh@example.com', 'mat-khau')
    await new Promise((resolve) => setTimeout(resolve, 100))
    await retried
    expect(cookies('PUT /api/v1/me/progress').filter((c) => c !== `${COOKIE}=minhan`)).toEqual([])
    await isBinh()
  })

  it('getSession đang bay lúc đăng xuất không ghi cookie cũ trở lại SecureStore', async () => {
    await stored('minhan')
    const renewal = hold('GET /api/auth/get-session')
    const renewing = renewSession()
    await settle()
    expect(renewals()).toBe(1)

    await signOut()
    renewal(session('minhan-moi', { user: AN, session: { id: '1' } }))
    await renewing
    await settle()
    expect(await storedCookie()).toBeNull()
    await me().catch(() => {})
    expect(cookies('GET /api/v1/me')).toEqual([null])
  })

  it('getSession cũ về sau khi người khác đã đăng nhập không thay cookie của người mới', async () => {
    await stored('minhan')
    const renewal = hold('GET /api/auth/get-session')
    const renewing = renewSession()
    await settle()
    await change()
    renewal(session('minhan-moi', { user: AN, session: { id: '1' } }))
    await renewing
    await isBinh()
  })

  it('cookie còn đang ghi vào SecureStore lúc đăng xuất thì vẫn bị xóa', async () => {
    let written!: () => void
    const set = jest.mocked(SecureStore.setItemAsync)
    const write = set.getMockImplementation()!
    set.mockImplementationOnce(async (...args) => { await new Promise<void>((resolve) => { written = resolve }); await write(...args) })
    const signing = signIn('minhan@example.com', 'mat-khau')
    await settle()
    const out = signOut()
    written()
    await Promise.all([signing, out])
    expect(await storedCookie()).toBeNull()
  })

  it('đăng xuất: server nhận cookie cũ; trả lời muộn của nó không xóa cookie của người mới', async () => {
    await stored('minhan')
    await me()
    const bye = hold('POST /api/auth/sign-out')
    await change()
    await settle()
    expect(cookies('POST /api/auth/sign-out')).toEqual([`${COOKIE}=minhan`])
    bye(json({ success: true }, 200, { 'set-cookie': `${COOKIE}=; Max-Age=0; Path=/` }))
    await isBinh()
  })

  it('lần đăng nhập bị bỏ dở về muộn không thay người đã đăng nhập sau nó', async () => {
    const first = hold('POST /api/auth/sign-in/email')
    const abandoned = signIn(AN.email, 'mat-khau')
    await settle()
    on('POST /api/auth/sign-in/email', () => session('binh'))
    await signIn(BINH.email, 'mat-khau')
    first(session('minhan'))
    await abandoned
    await isBinh()
  })
})

describe('gia hạn phiên', () => {
  const HOUR = 3600_000
  afterEach(() => jest.restoreAllMocks())

  it('không quá một lần mỗi giờ; cookie mới được cất', async () => {
    await stored('minhan')
    on('GET /api/auth/get-session', () => session('minhan-moi', { user: AN, session: { id: '1' } }))
    await Promise.all([renewSession(), renewSession()])
    await renewSession()
    expect(renewals()).toBe(1)
    expect(await storedCookie()).toContain('"minhan-moi"')

    const now = Date.now()
    jest.spyOn(Date, 'now').mockReturnValue(now + HOUR + 1000)
    await renewSession()
    expect(renewals()).toBe(2)
    // The phone's clock was a day ahead and has been put right.
    jest.mocked(Date.now).mockReturnValue(now - 24 * HOUR)
    await renewSession()
    expect(renewals()).toBe(3)
  })

  it('lần gọi hỏng không tính vào giờ đó và không đăng xuất', async () => {
    await stored('minhan')
    offline()
    await renewSession()
    on('GET /api/auth/get-session', () => json({}, 500))
    online()
    await renewSession()
    await renewSession()
    expect(renewals()).toBe(2)
    expect(await storedCookie()).toContain('"minhan"')
  })

  it('chưa đăng nhập thì không gọi; server nói phiên không còn thì kết thúc phiên', async () => {
    await renewSession()
    expect(renewals()).toBe(0)
    await stored('da-het-han')
    const ended = jest.fn()
    listen(ended)
    await renewSession()
    expect(ended).toHaveBeenCalledTimes(1)
    await settle()
    expect(await storedCookie()).toBeNull()
  })
})

it('React Query: lỗi 4xx không thử lại, 5xx và mất mạng thì có', async () => {
  await stored('minhan')
  const { queries } = currentSession()
  const load = (path: string) => queries.fetchQuery({ queryKey: [path], queryFn: () => list(path), retryDelay: 1 })
  on('GET /api/v1/a', () => json({ error: { code: 'NOT_FOUND', message: 'Không có' } }, 404))
  await expect(load('/api/v1/a')).rejects.toMatchObject({ status: 404 })
  expect(count('GET /api/v1/a')).toBe(1)

  let tries = 0
  on('GET /api/v1/b', () => (++tries < 3 ? json({}, 502) : json(ofAn)))
  await expect(load('/api/v1/b')).resolves.toEqual(ofAn)
  on('GET /api/v1/c', () => { if (++tries < 5) throw new TypeError('Network request failed'); return json(ofAn) })
  await expect(load('/api/v1/c')).resolves.toEqual(ofAn)
})
