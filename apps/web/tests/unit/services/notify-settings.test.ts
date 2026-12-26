import type { Me } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import { getRepo, isMockMode } from '@/server/repo'
import { getNotifySettings, saveNotifySettings } from '@/server/services/notify-settings'

const ME: Me = { id: 'u1', name: 'Minh Anh', email: 'a@example.com', avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null }
const ALL = ['new_chapter', 'reply', 'system']
// The mock always has the email row; the test database runs without SMTP and without an Expo token.
const emailAvailable = isMockMode()
const digestAt = async () => (await getRepo().getNotifySettings('u1'))!.digestAt
// The seed decides emailVerified; these tests need a known value.
const verified = (emailVerified: boolean) => {
  const real = getRepo().getNotifySettings.bind(getRepo())
  vi.spyOn(getRepo(), 'getNotifySettings').mockImplementation(async (id) => { const s = await real(id); return s && { ...s, emailVerified } })
}

beforeEach(() => { resetMockState(); verified(true) })
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers() })

it('mặc định nhận mọi loại, email tắt', async () => {
  expect(await getNotifySettings(ME)).toEqual({ kinds: ALL, emailDigest: false, emailVerified: true, emailAvailable, appPushAvailable: false })
})
it('bỏ một loại rồi bật lại, thứ tự luôn cố định', async () => {
  expect((await saveNotifySettings(ME, { kinds: ['reply'] })).kinds).toEqual(['reply'])
  expect((await getNotifySettings(ME)).kinds).toEqual(['reply'])
  expect((await saveNotifySettings(ME, { kinds: ['system', 'reply', 'new_chapter'] })).kinds).toEqual(ALL)
  expect((await saveNotifySettings(ME, { kinds: [] })).kinds).toEqual([])
})
it('chỉ gửi emailDigest thì kinds giữ nguyên', async () => {
  await saveNotifySettings(ME, { kinds: ['reply'] })
  expect(await saveNotifySettings(ME, { emailDigest: true })).toEqual({ kinds: ['reply'], emailDigest: true, emailVerified: true, emailAvailable, appPushAvailable: false })
})
it('bật email khi đang bật: digestAt giữ nguyên', async () => {
  vi.useFakeTimers({ now: new Date('2026-12-22T01:00:00Z'), toFake: ['Date'] })
  await saveNotifySettings(ME, { emailDigest: true })
  expect(await digestAt()).toBe('2026-12-22T01:00:00.000Z')
  vi.setSystemTime(new Date('2026-12-22T05:00:00Z'))
  await saveNotifySettings(ME, { emailDigest: true })
  expect(await digestAt()).toBe('2026-12-22T01:00:00.000Z')
})
it('tắt rồi bật: digestAt là giờ bật', async () => {
  vi.useFakeTimers({ now: new Date('2026-12-22T01:00:00Z'), toFake: ['Date'] })
  await saveNotifySettings(ME, { emailDigest: true })
  await saveNotifySettings(ME, { emailDigest: false })
  expect(await digestAt()).toBeNull()
  vi.setSystemTime(new Date('2026-12-22T05:00:00Z'))
  await saveNotifySettings(ME, { emailDigest: true })
  expect(await digestAt()).toBe('2026-12-22T05:00:00.000Z')
})
it('email chưa xác minh: bật bị 409 và không lưu gì, tắt vẫn được', async () => {
  vi.restoreAllMocks()
  verified(false)
  await expect(saveNotifySettings(ME, { kinds: [], emailDigest: true })).rejects.toMatchObject({ status: 409, code: 'EMAIL_UNVERIFIED' })
  expect((await getNotifySettings(ME)).kinds).toEqual(ALL)
  expect((await saveNotifySettings(ME, { emailDigest: false })).emailDigest).toBe(false)
})
it('khách: 401', async () => {
  await expect(getNotifySettings(null)).rejects.toMatchObject({ status: 401 })
  await expect(saveNotifySettings(null, { kinds: [] })).rejects.toMatchObject({ status: 401 })
})
