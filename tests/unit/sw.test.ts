// @vitest-environment node
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const ORIGIN = 'https://truyen.example'
interface Win { url: string; navigate: ReturnType<typeof vi.fn>; focus: ReturnType<typeof vi.fn> }

function load(windows: Win[] = [], UrlClass: unknown = URL) {
  const handlers: Record<string, (e: unknown) => void> = {}
  const showNotification = vi.fn(async () => {})
  const openWindow = vi.fn(async () => null)
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
  const self = {
    location: { origin: ORIGIN }, skipWaiting: vi.fn(), registration: { showNotification },
    clients: { claim: vi.fn(), openWindow, matchAll: vi.fn(async () => windows) },
    addEventListener: (type: string, fn: (e: unknown) => void) => { handlers[type] = fn },
  }
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, clients: self.clients, URL: UrlClass, fetch: fetchMock, encodeURIComponent, Promise })
  const fire = async (type: string, e: object) => {
    const waits: Promise<unknown>[] = []
    handlers[type]({ ...e, waitUntil: (p: Promise<unknown>) => waits.push(p) })
    await Promise.all(waits)
  }
  const push = (text: string | null) => fire('push', { data: text === null ? null : { json: () => JSON.parse(text) } })
  const click = async (data: unknown) => { const close = vi.fn(); await fire('notificationclick', { notification: { close, data } }); return close }
  return { handlers, showNotification, openWindow, fetchMock, push, click }
}
const win = (over: Partial<Win> = {}): Win => ({ url: `${ORIGIN}/`, navigate: vi.fn(async () => over as Win), focus: vi.fn(async () => {}), ...over })

const payload = { id: 'n1', body: 'Mùa Hạ vừa có chương 5.', href: '/truyen/mua-ha/chuong/5', tag: 'story:s1' }

it('push: hiện "Truyện Ơi" với chữ, tag, icon', async () => {
  const sw = load()
  await sw.push(JSON.stringify(payload))
  expect(sw.showNotification).toHaveBeenCalledExactlyOnceWith('Truyện Ơi', { body: payload.body, tag: payload.tag, icon: '/icons/icon-192.png', data: { id: 'n1', href: payload.href } })
})
it.each([['rỗng', null], ['không phải JSON', '{'], ['JSON lạ', '5'], ['null', 'null']])('push %s: vẫn hiện một thông báo chung', async (_n, text) => {
  const sw = load()
  await sw.push(text)
  expect(sw.showNotification).toHaveBeenCalledExactlyOnceWith('Truyện Ơi', expect.objectContaining({ body: 'Bạn có thông báo mới từ Truyện Ơi.' }))
})
it('chạm: đóng, đánh dấu đã đọc, điều hướng cửa sổ đang mở rồi đưa lên trước', async () => {
  const focus = vi.fn(async () => {})
  const w = win(); w.navigate = vi.fn(async () => ({ focus }))
  const sw = load([w])
  const close = await sw.click(payload)
  expect(close).toHaveBeenCalledOnce()
  expect(sw.fetchMock).toHaveBeenCalledExactlyOnceWith('/api/v1/me/notifications/n1/read', { method: 'PUT' })
  expect(w.navigate).toHaveBeenCalledExactlyOnceWith(`${ORIGIN}${payload.href}`)
  expect(focus).toHaveBeenCalledOnce()
  expect(sw.openWindow).not.toHaveBeenCalled()
})
it('chạm khi không có cửa sổ: mở cửa sổ mới', async () => {
  const sw = load()
  await sw.click(payload)
  expect(sw.openWindow).toHaveBeenCalledExactlyOnceWith(`${ORIGIN}${payload.href}`)
})
it('cửa sổ đang mở không điều hướng được (chưa do service worker này quản): mở cửa sổ mới', async () => {
  const sw = load([win({ navigate: vi.fn(async () => { throw new TypeError('not controlled') }) })])
  await sw.click(payload)
  expect(sw.openWindow).toHaveBeenCalledOnce()
})
it('đánh dấu đã đọc lỗi thì vẫn mở trang', async () => {
  const sw = load()
  sw.fetchMock.mockRejectedValue(new Error('mất mạng'))
  await sw.click(payload)
  expect(sw.openWindow).toHaveBeenCalledOnce()
})
it.each(['https://evil.com/x', '//evil.com', 'javascript:alert(1)', undefined, 5])('href lạ (%s): mở trang thông báo', async (href) => {
  const sw = load()
  await sw.click({ id: 'n1', href })
  expect(sw.openWindow).toHaveBeenCalledExactlyOnceWith(`${ORIGIN}/thong-bao`)
})
it('Safari 16 (chưa có URL.canParse): chạm vẫn mở đúng chương, href hỏng thì mở trang thông báo', async () => {
  class OldUrl extends URL { static canParse = undefined as never }
  const sw = load([], OldUrl)
  await sw.click(payload)
  await sw.click({ id: 'n1', href: 'http://[' })
  expect(sw.openWindow.mock.calls).toEqual([[`${ORIGIN}${payload.href}`], [`${ORIGIN}/thong-bao`]])
})
it('không có dữ liệu: mở trang thông báo, không gọi API', async () => {
  const sw = load()
  await sw.click(undefined)
  expect(sw.fetchMock).not.toHaveBeenCalled()
  expect(sw.openWindow).toHaveBeenCalledExactlyOnceWith(`${ORIGIN}/thong-bao`)
})
it('không đăng ký fetch: mọi request vẫn đi thẳng ra mạng', () => {
  expect(Object.keys(load().handlers).sort()).toEqual(['activate', 'install', 'notificationclick', 'push'])
})
