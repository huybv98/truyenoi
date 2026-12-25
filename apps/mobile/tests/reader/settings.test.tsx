import { AN, BINH, json, offline, on, online, requests, session, stored } from '../server'
import { act, renderHook } from '@testing-library/react-native'
import { DEFAULT_COMIC_SETTINGS, DEFAULT_TEXT_SETTINGS } from '@truyenoi/api/reader-settings'
import type { ReaderSettings } from '@truyenoi/api/types'
import { signIn, signOut } from '@/api/auth'
import { SessionProvider, useSession } from '@/api/session'
import { kv } from '@/api/storage'
import { useReaderSettings } from '@/reader/use-reader-settings'
import { settle } from '../lists'

const SAVE = 'PUT /api/v1/me/reader-settings'
const NOW = '2026-12-25T12:00:00.000Z'
const EARLIER = '2026-12-25T10:00:00.000Z'
const big = { ...DEFAULT_TEXT_SETTINGS, fontSize: 24, bg: 'black' as const }

/** What the server keeps for each person, newest edit of each part. */
let kept: Record<string, ReaderSettings | null>
const sent = () => requests.filter((r) => r.route === SAVE).map((r) => r.body)
const personOf = (cookie: string | null) => (cookie?.includes('=binh') ? BINH : AN)

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(NOW) })
  await stored('minhan')
  kept = { minhan: null, binh: null }
  on('GET /api/v1/me', ({ cookie }) => json({ ...personOf(cookie), readerSettings: kept[personOf(cookie).id] }))
  on(SAVE, ({ cookie, body }) => {
    const { updatedAt, ...part } = body as ReaderSettings
    kept[personOf(cookie).id] = { ...kept[personOf(cookie).id], ...part, updatedAt, ...('text' in part ? { textUpdatedAt: updatedAt } : { comicUpdatedAt: updatedAt }) }
    return json(kept[personOf(cookie).id])
  })
})
afterEach(() => { jest.useRealTimers() })

async function open() {
  const hook = await renderHook(() => ({ text: useReaderSettings('text'), comic: useReaderSettings('comic'), me: useSession().me }), { wrapper: SessionProvider })
  await settle()
  const { result } = hook
  return {
    ...hook,
    text: () => result.current.text[0],
    bigger: () => act(async () => result.current.text[1]({ fontSize: result.current.text[0].fontSize + 1 })),
    paged: () => act(async () => result.current.comic[1]({ mode: 'page' })),
  }
}

it('chưa chỉnh gì thì theo bản tài khoản, hoặc mặc định; không gửi gì', async () => {
  const fresh = await open()
  expect(fresh.text()).toEqual(DEFAULT_TEXT_SETTINGS)
  await fresh.unmount()
  kept.minhan = { text: big, updatedAt: EARLIER }
  const reader = await open()
  expect(reader.text()).toEqual(big)
  await settle(5000)
  expect(sent()).toEqual([])
})

it('đổi liên tiếp: hiện ngay, gửi một lần sau lần đổi cuối 1 giây, chỉ loại đã đổi', async () => {
  const reader = await open()
  for (let i = 0; i < 3; i++) { await reader.bigger(); await settle(300) }
  expect(reader.text().fontSize).toBe(21)
  await settle(600)
  expect(sent()).toEqual([])
  await settle(100)
  expect(sent()).toEqual([{ text: { ...DEFAULT_TEXT_SETTINGS, fontSize: 21 }, updatedAt: '2026-12-25T12:00:00.600Z' }])
  // Saved: it is not sent again, now or when a reader opens later.
  await reader.unmount()
  const later = await open()
  await settle(5000)
  expect(later.text().fontSize).toBe(21)
  expect(sent()).toHaveLength(1)
})

it('rời trình đọc trước khi gửi vẫn gửi; chữ và truyện tranh không chờ nhau', async () => {
  const reader = await open()
  await reader.bigger()
  await reader.paged()
  await reader.unmount()
  await settle(1000)
  expect(sent()).toEqual([
    { text: { ...DEFAULT_TEXT_SETTINGS, fontSize: 19 }, updatedAt: NOW },
    { comic: { ...DEFAULT_COMIC_SETTINGS, mode: 'page' }, updatedAt: NOW },
  ])
})

it('mất mạng lúc gửi: giữ bản trên máy, lần mở sau gửi lại; bản tài khoản mới hơn thì thắng', async () => {
  const reader = await open()
  offline()
  await reader.bigger()
  await settle(1000)
  expect(reader.text().fontSize).toBe(19)
  await reader.unmount()

  online()
  const again = await open()
  await settle(1000)
  expect(again.text().fontSize).toBe(19)
  expect(sent()).toHaveLength(1)
  await again.unmount()

  // Edited on the web since.
  kept.minhan = { text: big, updatedAt: '2026-12-25T13:00:00.000Z' }
  const last = await open()
  await settle(1000)
  expect(last.text()).toEqual(big)
  expect(sent()).toHaveLength(1)
})

it('mỗi loại so theo giờ sửa của riêng nó', async () => {
  const reader = await open()
  offline()
  await reader.bigger()
  await settle(1000)
  await reader.unmount()
  online()
  // The comic part is newer than the edit of the text on this phone; the text part is not.
  const later = '2026-12-25T14:00:00.000Z'
  kept.minhan = { text: big, comic: DEFAULT_COMIC_SETTINGS, updatedAt: later, textUpdatedAt: EARLIER, comicUpdatedAt: later }
  const again = await open()
  expect(again.text().fontSize).toBe(19)
})

it('đồng hồ điện thoại chạy chậm: bản đổi vẫn thắng; server kéo giờ về thì theo giờ của server, không gửi mãi', async () => {
  const ahead = '2026-12-25T12:30:00.000Z'
  kept.minhan = { text: big, updatedAt: ahead }
  const reader = await open()
  await reader.bigger()
  expect(reader.text().fontSize).toBe(25)
  // The server's clock says something else than the phone's.
  on(SAVE, ({ body }) => json((kept.minhan = { ...(body as ReaderSettings), updatedAt: EARLIER })))
  await settle(1000)
  expect(Date.parse((sent()[0] as unknown as ReaderSettings).updatedAt)).toBeGreaterThan(Date.parse(ahead))
  await settle(10_000)
  await reader.unmount()
  const again = await open()
  await settle(10_000)
  expect(again.text().fontSize).toBe(25)
  expect(sent()).toHaveLength(1)
})

it('đăng xuất: bỏ bản trên máy và bản chờ gửi, người sau không nhận cài đặt của người trước', async () => {
  const reader = await open()
  await reader.bigger()
  await act(async () => { await signOut() })
  await settle(5000)
  expect(sent()).toEqual([])
  expect([kv.get('truyen-reader-text'), kv.get('truyen-reader-comic')]).toEqual([null, null])

  await act(async () => { await signIn('binh@example.com', 'x') })
  await act(async () => reader.result.current.me ?? null)
  await reader.unmount()
  const other = await open()
  await settle(5000)
  expect(other.result.current.me?.id).toBe('binh')
  expect(other.text()).toEqual(DEFAULT_TEXT_SETTINGS)
  expect(sent()).toEqual([])
})

it('bản của người khác còn sót trên máy thì không dùng và không gửi', async () => {
  const reader = await open()
  offline()
  await reader.bigger()
  await settle(1000)
  await reader.unmount()
  // Their session was lost without a sign-out, for example with the phone's key store.
  online()
  on('POST /api/auth/sign-in/email', () => session('binh'))
  const left = kv.get('truyen-reader-text')
  await signOut()
  kv.set('truyen-reader-text', left!)
  await signIn('binh@example.com', 'x')
  const other = await open()
  await settle(5000)
  expect(other.result.current.me?.id).toBe('binh')
  expect(other.text()).toEqual(DEFAULT_TEXT_SETTINGS)
  expect(sent()).toEqual([])
})
