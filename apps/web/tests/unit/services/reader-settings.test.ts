import type { Me, ReaderSettings } from '@truyenoi/api/types'
import { DEFAULT_COMIC_SETTINGS, DEFAULT_TEXT_SETTINGS } from '@truyenoi/api/reader-settings'
import { getRepo } from '@/server/repo'
import { resetMockState } from '@/server/mock/repo'
import { saveReaderSettings } from '@/server/services/users'

vi.mock('@/server/session', () => ({ getViewer: async () => null }))

beforeEach(resetMockState)

// Spec 2026-12-13-dong-bo-cai-dat-doc: last write wins by updatedAt, kept on the account.
const U1: Me = { id: 'u1', name: 'x', email: 'x@x', avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null }
const text = { ...DEFAULT_TEXT_SETTINGS, fontSize: 22, bg: 'black' as const }
const comic = { ...DEFAULT_COMIC_SETTINGS, mode: 'page' as const, direction: 'rtl' as const }
const stored = async () => (await getRepo().findUser('u1'))?.readerSettings

it('lưu lần đầu, findUser trả lại; người khác không bị ảnh hưởng', async () => {
  expect(await stored()).toBeNull()
  const s: ReaderSettings = { text, updatedAt: '2026-12-13T10:00:00.000Z' }
  const kept = { ...s, textUpdatedAt: s.updatedAt }
  expect(await saveReaderSettings(U1, s)).toEqual(kept)
  expect(await stored()).toEqual(kept)
  expect((await getRepo().findUser('u-khac'))?.readerSettings).toBeNull()
})

it('bản gửi lên cũ hơn bị bỏ qua và nhận lại bản đang lưu', async () => {
  const s: ReaderSettings = { text, comic, updatedAt: '2026-12-13T10:00:00.000Z' }
  const kept = { ...s, textUpdatedAt: s.updatedAt, comicUpdatedAt: s.updatedAt }
  await saveReaderSettings(U1, s)
  expect(await saveReaderSettings(U1, { text: DEFAULT_TEXT_SETTINGS, updatedAt: '2026-12-13T09:59:59.000Z' })).toEqual(kept)
  expect(await stored()).toEqual(kept)
})

it('chỉ gửi một phần thì phần kia giữ nguyên; giờ lệch định dạng vẫn so theo thời điểm', async () => {
  await saveReaderSettings(U1, { text, updatedAt: '2026-12-13T10:00:00.000Z' })
  const out = await saveReaderSettings(U1, { comic, updatedAt: '2026-12-13T17:00:01+07:00' })
  expect(out).toEqual({ text, comic, updatedAt: '2026-12-13T10:00:01.000Z', textUpdatedAt: '2026-12-13T10:00:00.000Z', comicUpdatedAt: '2026-12-13T10:00:01.000Z' })
  expect(await stored()).toEqual(out)
})

it('giờ ở tương lai được kẹp về giờ server', async () => {
  const before = Date.now()
  const out = await saveReaderSettings(U1, { text, updatedAt: '2999-01-01T00:00:00.000Z' })
  expect(Date.parse(out.updatedAt)).toBeGreaterThanOrEqual(before)
  expect(Date.parse(out.updatedAt)).toBeLessThanOrEqual(Date.now())
  // A later real edit still wins over it.
  expect((await saveReaderSettings(U1, { text: DEFAULT_TEXT_SETTINGS, updatedAt: new Date(Date.now() + 5).toISOString() })).text).toEqual(DEFAULT_TEXT_SETTINGS)
})

it('khách 401', async () => {
  await expect(saveReaderSettings(null, { text, updatedAt: '2026-12-13T10:00:00.000Z' })).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
})

it('mỗi phần so theo giờ sửa của riêng nó: sửa truyện tranh không làm bản chữ đang chờ gửi thành cũ', async () => {
  await saveReaderSettings(U1, { text, updatedAt: '2026-12-13T10:00:00.000Z' })
  await saveReaderSettings(U1, { comic, updatedAt: '2026-12-13T10:05:00.000Z' })
  // An older client sends only the top-level time; it still orders the part it sends.
  const text2 = { ...text, fontSize: 16 }
  expect(await saveReaderSettings(U1, { text: text2, updatedAt: '2026-12-13T10:02:00.000Z' })).toEqual({
    text: text2, comic, updatedAt: '2026-12-13T10:05:00.000Z', textUpdatedAt: '2026-12-13T10:02:00.000Z', comicUpdatedAt: '2026-12-13T10:05:00.000Z',
  })
  // A part time wins over the top-level one; an older text edit is ignored even though its top-level time is newer.
  const out = await saveReaderSettings(U1, { text: DEFAULT_TEXT_SETTINGS, textUpdatedAt: '2026-12-13T10:01:00.000Z', updatedAt: '2026-12-13T10:09:00.000Z' })
  expect(out.text).toEqual(text2)
  expect(out.textUpdatedAt).toBe('2026-12-13T10:02:00.000Z')
})
