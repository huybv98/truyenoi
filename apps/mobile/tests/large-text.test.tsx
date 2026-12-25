import { AN, json, on, stories, story } from './server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { Dimensions } from 'react-native'
import { open as explore } from './explore/screen'
import { settle } from './lists'
import { audio, serveAudio } from './listen/screen'
import { serveLibrary } from './me/screen'
import { chapter, open, PAGE, press, serve, STORY } from './story/screen'

/** The phone's font size setting; Jest's own default is 2. */
const phoneFont = (fontScale: number) => act(async () => Dimensions.set({ window: { ...Dimensions.get('window'), fontScale }, screen: Dimensions.get('screen') }))

const lists: [string, () => Promise<unknown>, (string | RegExp)[]][] = [
  ['dòng truyện', () => explore('/kham-pha', stories(1)), ['Truyện 1', 'Tiểu thuyết · 10 chương · Đang ra', /^Lăng Vân · .+ trước$/]],
  ['tủ truyện', () => {
    serveLibrary({ reading: [{ story: story(1), readChapter: 3, lastReadAt: '2026-12-01T00:00:00.000Z', newChapters: 0 }] })
    return open('/tu-truyen')
  }, ['Truyện 1', 'Tiểu thuyết · Đang ra']],
  ['danh sách chương', () => {
    serve({ chapterCount: 2, viewer: { readChapter: 2 } }, { chapters: [chapter(1), chapter(2)] })
    return open(`${PAGE}?tab=chapters`)
  }, ['Chương 1: Tên 1', 'Chương 2: Tên 2 · đang đọc']],
  ['danh sách chương có audio', async () => {
    serveAudio()
    on(`${STORY}/chapters/1/audio`, () => json(audio(1, { title: 'Khởi đầu' })))
    await open(`${PAGE}/nghe/1`)
    await press('Danh sách chương')
    await settle(100)
  }, ['Chương 1: Tên 1', 'Chương 4: Tên 4']],
  ['gợi ý tìm kiếm', async () => {
    await explore('/tim-kiem', stories(1))
    await fireEvent.changeText(screen.getByLabelText('Tìm truyện, tác giả'), 'truyện')
    await settle(250)
    await settle(100)
  }, ['Truyện 1', 'Lăng Vân']],
  ['truyện giống tên trên địa chỉ', () => {
    on(STORY, () => json({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy' } }, 404))
    return explore(PAGE, stories(1))
  }, ['Truyện 1']],
  ['người đã chặn', () => {
    on('GET /api/v1/me/blocks', () => json([{ id: 'u1', name: 'Người Một', avatarUrl: null, blockedAt: '2026-12-01T00:00:00.000Z' }]))
    return open('/toi/da-chan')
  }, ['Người Một']],
  ['tên và email ở Tôi', () => open('/toi'), [AN.name, AN.email]],
]

beforeEach(() => { jest.useFakeTimers() })
afterEach(() => jest.useRealTimers())

it.each(lists)('cỡ chữ lớn của máy: %s có thêm một dòng, vì chữ to hơn thì chỗ cho chữ ít đi', async (_, show, texts) => {
  await show()
  const lines = () => texts.map((text) => screen.getByText(text).props.numberOfLines as unknown)
  await phoneFont(1)
  expect(lines()).toEqual(texts.map(() => 1))
  await phoneFont(1.3)
  expect(lines()).toEqual(texts.map(() => 2))
})
