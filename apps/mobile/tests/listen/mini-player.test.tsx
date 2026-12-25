import { json, on } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { PRESETS } from '@truyenoi/api/story-query'
import { DeviceEventEmitter, StyleSheet, type ViewStyle } from 'react-native'
import { ALL, listOf, many } from '../comments/screen'
import { settle } from '../lists'
import { PAGES, serveComic } from '../reader/comic-screen'
import { layPager, tapAt } from '../reader/fingers'
import { publish, refused, text, TOTAL } from '../reader/screen'
import { twice } from '../reader/text-screen'
import { button, link, PAGE, press, STORY } from '../story/screen'
import { phone } from './native-audio'
import { at, AUDIO, audio, back, file, go, heard, list, listen, places, player, run, serveAudio } from './screen'

type Node = ReturnType<typeof screen.getByText>
const styleOf = (node: Node) => StyleSheet.flatten(node.props.style) as ViewStyle
const lay = (node: Node, height: number) => fireEvent(node, 'layout', { persist: () => {}, nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } })
/** Room below everything on the screen that holds `node`. */
const roomBelow = (node: Node) => { let sum = 0; for (let at: Node | null = node; at; at = at.parent) sum += Number(styleOf(at)?.paddingBottom ?? 0); return sum }
const HEIGHT = 60
const MIDDLE = 195, RIGHT = 350

/** Listens to chapter 1, then opens `url`; the phone gives the player its height. */
async function listenAt(url: string) {
  serveAudio()
  await listen(at(1))
  await press('Phát')
  await go(url)
  if (player()) await lay(player()!, HEIGHT)
}

it('không nghe gì thì không có; ẩn ở màn nghe; ở màn khác có tên truyện, chương, và mở lại màn nghe', async () => {
  serveAudio()
  await listen('/toi')
  expect(player()).toBeNull()
  await go(at(1))
  await press('Phát')
  await run(3000)
  expect(player()).toBeNull()
  await back()
  expect(within(player()!).getByText('Mưa hạ')).toBeOnTheScreen()
  expect(within(player()!).getByText('Chương 1: Tên 1')).toBeOnTheScreen()
  await fireEvent.press(link('Mở màn nghe'))
  await run(1000)
  expect(screen).toHavePathname(at(1))
  expect(player()).toBeNull()
  expect(heard()).toEqual([[file(1), 4]])
})

it('lùi 15 giây, phát/dừng, đóng', async () => {
  await listenAt('/toi')
  await run(20_000)
  await press('Lùi 15 giây')
  await run()
  expect(heard()).toEqual([[file(1), 5]])
  await press('Tạm dừng')
  expect(heard()).toEqual([])
  expect(places().at(-1)).toEqual([1, 5])
  await press('Phát')
  await run(2000)
  expect(heard()).toEqual([[file(1), 7]])
  const old = list()
  await press('Đóng trình phát')
  await run()
  expect(player()).toBeNull()
  expect(old.released).toBe(true)
  expect(places().at(-1)).toEqual([1, 7])
})

it('đóng ở màn khác rồi quay lại màn nghe: mở lại chương ở chỗ đã lưu, chưa phát', async () => {
  await listenAt('/kham-pha')
  await run(3000)
  await press('Đóng trình phát')
  await back()
  await run()
  expect(screen).toHavePathname(at(1))
  expect(button('Phát')).toBeOnTheScreen()
  expect(heard()).toEqual([])
})

it('hết chương khi ở màn khác: chỉ trình phát nhỏ đổi, màn đang mở không đổi', async () => {
  await listenAt('/toi')
  await run(101_000)
  expect(screen).toHavePathname('/toi')
  expect(within(player()!).getByText('Chương 2: Tên 2')).toBeOnTheScreen()
})

it('đang tải; hai câu lỗi, mỗi câu có Thử lại', async () => {
  serveAudio()
  phone.slow.add(file(1))
  on(AUDIO(2), refused(429))
  await listen(at(1))
  await press('Phát')
  await go('/toi')
  expect(within(player()!).getByText('Đang tải…')).toBeOnTheScreen()
  await run(16_000)
  expect(within(player()!).getByText('Không phát được audio')).toBeOnTheScreen()
  expect(within(player()!).queryByText('Đang tải…')).toBeNull()
  phone.slow.clear()
  await press('Thử lại')
  await run(1000)
  expect(heard()).toEqual([[file(1), 1]])
  await run(101_000)
  expect(within(player()!).getByText('Không tải được chương sau')).toBeOnTheScreen()
  on(AUDIO(2), () => json(audio(2)))
  await press('Thử lại')
  await run(1000)
  expect(heard()).toEqual([[file(2), 1]])
})

describe('chỗ đứng', () => {
  it('trên thanh dưới; nội dung của mục chừa chỗ', async () => {
    await listenAt('/toi')
    await lay(screen.getByLabelText('Menu dưới'), 56)
    expect(styleOf(player()!)).toMatchObject({ position: 'absolute', bottom: 56, paddingBottom: 0 })
    expect(roomBelow(screen.getByRole('header', { name: 'Minh An' }))).toBeGreaterThanOrEqual(HEIGHT)
    await press('Đóng trình phát')
    expect(roomBelow(screen.getByRole('header', { name: 'Minh An' }))).toBeLessThan(HEIGHT)
  })

  it('màn không có gì ở đáy: sát đáy, tự chừa phần của máy; màn chừa chỗ', async () => {
    await listenAt('/kham-pha')
    await fireEvent(screen.root as Node, 'insetsChange', { nativeEvent: { insets: { top: 24, right: 0, bottom: 48, left: 0 }, frame: { x: 0, y: 0, width: 360, height: 640 } } })
    expect(styleOf(player()!)).toMatchObject({ bottom: 0, paddingBottom: 48 })
    expect(roomBelow(screen.getByRole('link', { name: PRESETS.all.title }))).toBeGreaterThanOrEqual(HEIGHT)
  })

  it.each([['/toi/ho-so', 'Lưu'], ['/toi/xoa-tai-khoan', 'Xóa vĩnh viễn']])('%s: nút %s và dòng cuối không nằm dưới trình phát, bàn phím mở thì cuộn tới được', async (url, name) => {
    on('GET /api/v1/me/delete-preview', () => json({ stories: 0 }))
    await listenAt(url)
    expect(roomBelow(button(name))).toBeGreaterThanOrEqual(HEIGHT)
    // The part that scrolls ends where the keyboard begins: 640 - 81 (header) - 60 (player) high, 300 of 640 covered.
    let page: Node = button(name)
    while (page.type !== 'RCTScrollView') page = page.parent!
    page = page.parent!
    await fireEvent(page, 'layout', { persist: () => {}, nativeEvent: { layout: { x: 0, y: 81, width: 360, height: 499 } } })
    await act(async () => { DeviceEventEmitter.emit('keyboardWillShow', { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: 340, width: 360, height: 300 } }) })
    expect(styleOf(page).paddingBottom).toBe(240)
  })

  it('trang truyện: trên thanh Đọc/Nghe, danh sách chừa chỗ ở cuối', async () => {
    serveAudio()
    await listen(PAGE)
    const end = () => Number((StyleSheet.flatten(screen.getByTestId('story').props.contentContainerStyle) as ViewStyle).paddingBottom)
    const before = end()
    await go(at(1))
    await press('Phát')
    await back()
    await lay(player()!, HEIGHT)
    await lay(screen.getByTestId('action-bar'), 71)
    expect(styleOf(player()!)).toMatchObject({ bottom: 71, paddingBottom: 0 })
    expect(end()).toBe(before + HEIGHT)
  })

  it('trang bình luận: trên ô viết; bàn phím mở thì ẩn', async () => {
    serveAudio()
    on(`${STORY}/comments`, listOf(many(3)))
    await listen(at(1))
    await press('Phát')
    await go(ALL)
    await lay(player()!, HEIGHT)
    await lay(screen.getByTestId('composer'), 65)
    expect(styleOf(player()!)).toMatchObject({ bottom: 65, paddingBottom: 0 })
    expect((StyleSheet.flatten(screen.getByTestId('comments').props.contentContainerStyle) as ViewStyle).paddingBottom).toBe(16 + HEIGHT)
    const keys = { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: 340, width: 360, height: 300 } }
    await act(async () => { DeviceEventEmitter.emit('keyboardDidShow', keys) })
    expect(player()).toBeNull()
    await act(async () => { DeviceEventEmitter.emit('keyboardDidHide', keys) })
    expect(player()).toBeOnTheScreen()
  })

  it('trình đọc chữ: chỉ hiện khi công cụ mở, nằm trên công cụ, ngoài trang đọc', async () => {
    serveAudio({ chapterCount: TOTAL })
    publish(...[1, 2].map((n) => text(n)))
    on(`${STORY}/comments`, listOf([]))
    await listen(at(1))
    await press('Phát')
    await go(`${PAGE}/chuong/1`)
    await settle(1000)
    expect(player()).toBeNull()
    await twice()
    await lay(screen.getByTestId('reader-tools'), 80)
    // 16 below the tools, and 8 between them and the player.
    expect(styleOf(player()!)).toMatchObject({ bottom: 16 + 80 + 8, paddingBottom: 0 })
    // A tap on it does not reach the page: it is no part of it.
    for (let node: Node | null = player(); node; node = node.parent) expect(node.props.testID).not.toBe('reader-page')
    await press('Tạm dừng')
    expect(player()).toBeOnTheScreen()
    await twice()
    expect(player()).toBeNull()
  })

  it('truyện tranh từng trang: chỉ hiện cùng công cụ, ngoài vùng lật trang; lời báo ở cuối nằm trên trình phát', async () => {
    serveComic({}, { mode: 'page' })
    on(AUDIO(1), () => json(audio(1, { nextN: null })))
    await listen(at(1))
    await press('Phát')
    await go(`${PAGE}/chuong/${TOTAL}`)
    await layPager()
    expect(player()).toBeNull()
    for (let i = 0; i < PAGES; i++) await tapAt(RIGHT)
    const said = () => {
      let node: Node | null = screen.getByText('Bạn đã đọc tới chương mới nhất')
      while (node && styleOf(node)?.bottom === undefined) node = node.parent
      return Number(styleOf(node!).bottom)
    }
    expect(said()).toBe(96)
    await tapAt(MIDDLE)
    await lay(screen.getByTestId('reader-tools'), 128)
    await lay(player()!, HEIGHT)
    const { bottom, borderRadius } = styleOf(player()!)
    expect(bottom).toBe(16 + 128 + 8)
    expect(borderRadius).toBeGreaterThan(0)
    expect(said()).toBeGreaterThanOrEqual(Number(bottom) + HEIGHT)
    for (let node: Node | null = player(); node; node = node.parent) expect(node.props.testID).not.toBe('comic-pager')
    await tapAt(MIDDLE)
    expect(player()).toBeNull()
    expect(said()).toBe(96)
  })
})
