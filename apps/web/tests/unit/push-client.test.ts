import type * as Client from '@/lib/push-client'

const KEY = Buffer.alloc(65, 7).toString('base64url')
const json = { endpoint: 'https://web.push.apple.com/x', keys: { p256dh: 'p', auth: 'a' } }
let sub: { endpoint: string; options?: { applicationServerKey: ArrayBuffer | null }; toJSON: () => typeof json; unsubscribe: ReturnType<typeof vi.fn> } | null
let existing: typeof sub
const subscribe = vi.fn()
const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()
const calls = () => fetchMock.mock.calls.map(([url, init]) => `${init?.method} ${url}`)
const permission = { value: 'default' as NotificationPermission, answer: 'granted' as NotificationPermission }

// Fresh module each time: "already synced" is module state, as it is per page load in the browser.
let c: typeof Client
beforeEach(async () => {
  vi.resetModules()
  c = await import('@/lib/push-client')
  localStorage.clear()
  sub = { endpoint: json.endpoint, toJSON: () => json, unsubscribe: vi.fn(async () => { existing = null; return true }) }
  existing = null
  permission.value = 'default'; permission.answer = 'granted'
  subscribe.mockReset().mockImplementation(async () => { existing = sub; return sub })
  fetchMock.mockReset().mockImplementation(async () => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', { get permission() { return permission.value }, requestPermission: vi.fn(async () => (permission.value = permission.answer)) })
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve({ pushManager: { subscribe, getSubscription: async () => existing } }) } })
})
afterEach(() => {
  vi.unstubAllGlobals(); vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})
const device = (userAgent: string, platform: string, maxTouchPoints: number, standalone: boolean) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: maxTouchPoints })
  vi.stubGlobal('matchMedia', () => ({ matches: standalone }))
}

describe('readPushState', () => {
  it('iPhone và iPad mở trong Safari: cần thêm vào màn hình chính', async () => {
    vi.stubGlobal('PushManager', undefined)
    device('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'iPhone', 5, false)
    expect(await c.readPushState(KEY, 'u1')).toBe('ios-install')
    device('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5, false)
    expect(await c.readPushState(KEY, 'u1')).toBe('ios-install')
  })
  it('iPhone đã mở từ màn hình chính: bật được', async () => {
    device('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'iPhone', 5, true)
    expect(await c.readPushState(KEY, 'u1')).toBe('off')
  })
  it('trình duyệt không có Push API', async () => {
    vi.stubGlobal('PushManager', undefined)
    device('Mozilla/5.0 (X11; Linux)', 'Linux', 0, false)
    expect(await c.readPushState(KEY, 'u1')).toBe('unsupported')
  })
  it('đã chặn quyền, đang tắt, đang bật; đăng ký của tài khoản khác tính là tắt', async () => {
    permission.value = 'denied'
    expect(await c.readPushState(KEY, 'u1')).toBe('denied')
    permission.value = 'granted'
    expect(await c.readPushState(KEY, 'u1')).toBe('off')
    await c.enablePush(KEY, 'u1')
    expect(await c.readPushState(KEY, 'u1')).toBe('on')
    expect(await c.readPushState(KEY, 'u2')).toBe('off')
  })
  it('khóa của server đã đổi: đăng ký cũ không nhận được gì nữa nên tính là tắt; trình duyệt không cho biết khóa thì vẫn là bật', async () => {
    await c.enablePush(KEY, 'u1')
    const madeWith = async (options: NonNullable<typeof sub>['options']) => { existing = { ...sub!, options }; return c.readPushState(KEY, 'u1') }
    expect(await madeWith({ applicationServerKey: new Uint8Array(65).fill(8).buffer })).toBe('off')
    expect(await madeWith({ applicationServerKey: new Uint8Array(65).fill(7).buffer })).toBe('on')
    expect(await madeWith({ applicationServerKey: null })).toBe('on')
    expect(await madeWith(undefined)).toBe('on')
  })
})

describe('bật và tắt', () => {
  it('bật: xin quyền, đăng ký với khóa của server, gửi lên API', async () => {
    expect(await c.enablePush(KEY, 'u1')).toBe('on')
    const opts = subscribe.mock.calls[0][0]
    expect(opts.userVisibleOnly).toBe(true)
    expect([...opts.applicationServerKey]).toEqual(Array(65).fill(7))
    expect(calls()).toEqual(['PUT /api/v1/me/push'])
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual(json)
  })
  it.each([['default', 'off'], ['denied', 'denied']] as const)('người dùng trả lời %s: %s, không đăng ký, không gọi API', async (answer, state) => {
    permission.answer = answer
    expect(await c.enablePush(KEY, 'u1')).toBe(state)
    expect(subscribe).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('API lỗi: hủy đăng ký ở trình duyệt rồi báo lỗi', async () => {
    fetchMock.mockResolvedValue(Response.json({ error: { code: 'INTERNAL', message: 'Hỏng' } }, { status: 500 }))
    await expect(c.enablePush(KEY, 'u1')).rejects.toMatchObject({ message: 'Hỏng', status: 500, code: 'INTERNAL' })
    expect(sub!.unsubscribe).toHaveBeenCalledOnce()
    expect(await c.readPushState(KEY, 'u1')).toBe('off')
  })
  it('đăng ký cũ dùng khóa khác: hủy rồi đăng ký lại', async () => {
    const old = { ...sub!, unsubscribe: vi.fn(async () => { existing = null; return true }) }
    existing = old
    subscribe.mockImplementationOnce(async () => { throw new DOMException('khóa khác', 'InvalidStateError') })
    expect(await c.enablePush(KEY, 'u1')).toBe('on')
    expect(old.unsubscribe).toHaveBeenCalledOnce()
    expect(subscribe).toHaveBeenCalledTimes(2)
  })
  it('tắt: hủy ở trình duyệt và xóa ở server; API lỗi vẫn tắt', async () => {
    await c.enablePush(KEY, 'u1')
    fetchMock.mockClear().mockRejectedValue(new Error('mất mạng'))
    await c.disablePush()
    expect(calls()).toEqual(['DELETE /api/v1/me/push'])
    expect(sub!.unsubscribe).toHaveBeenCalledOnce()
    expect(await c.readPushState(KEY, 'u1')).toBe('off')
  })
})

describe('syncPush', () => {
  it('chưa từng bật: không gọi gì', async () => {
    await c.syncPush('u1')
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('đúng tài khoản: gắn lại với phiên hiện tại, một lần mỗi lần tải trang', async () => {
    existing = sub; localStorage.setItem('push-user', 'u1')
    await Promise.all([c.syncPush('u1'), c.syncPush('u1')])
    await c.syncPush('u1')
    expect(calls()).toEqual(['PUT /api/v1/me/push'])
  })
  it('tài khoản khác: hủy đăng ký cũ ở trình duyệt và server', async () => {
    existing = sub; localStorage.setItem('push-user', 'u1')
    await c.syncPush('u2')
    expect(calls()).toEqual(['DELETE /api/v1/me/push'])
    expect(sub!.unsubscribe).toHaveBeenCalledOnce()
    expect(localStorage.getItem('push-user')).toBeNull()
  })
  it('API lỗi: im lặng, giữ đăng ký', async () => {
    existing = sub; localStorage.setItem('push-user', 'u1')
    fetchMock.mockRejectedValue(new Error('mất mạng'))
    await expect(c.syncPush('u1')).resolves.toBeUndefined()
    expect(sub!.unsubscribe).not.toHaveBeenCalled()
  })
})
