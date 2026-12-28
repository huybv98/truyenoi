import { count, hold, json, on, stored } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter, type RenderRouterResult } from 'expo-router/testing-library'
import { useState } from 'react'
import { AccessibilityInfo, Button, ScrollView, StyleSheet } from 'react-native'
import { signOut } from '@/api/auth'
import { CommentList } from '@/comments/CommentList'
import { settle } from '../lists'
import { button, link, PAGE, press, serve, texts } from '../story/screen'
import { modalOf } from '../ui/wrapper'
import { accept, asked, bodies, comment, field, LIST, listOf, many, onlyFieldShrinks, refuse, SEND, sent, styleOf, type, type Node } from './screen'

const INK = '#18181b'
const BOX = 'Viết bình luận'
const inChapter = (total: number) => many(total).map((c) => ({ ...c, chapterN: 7 }))

/** Stands in for the reader of Task 8, whose list scrolls and uses its rows again for other chapters. */
function Reader() {
  const [n, setN] = useState(7)
  return <ScrollView><Button title="chương sau" onPress={() => setN(n + 1)} /><CommentList slug="mua-ha" n={n} color={INK} /></ScrollView>
}
async function open(): Promise<RenderRouterResult> {
  await stored('minhan')
  const app = await renderRouter({ appDir: './app', overrides: { '(app)/truyen/[slug]/index': Reader } }, { initialUrl: PAGE })
  await settle(100)
  await settle(100)
  return app
}

beforeEach(() => serve())

it('ba bình luận mới nhất của chương; Xem tất cả đếm theo máy chủ và mở đúng danh sách', async () => {
  on(LIST, listOf([...inChapter(4), comment(9, { chapterN: 8 })]))
  const app = await open()
  expect(asked()).toEqual(['?sort=new&page=1&chapter=7'])
  expect(bodies()).toEqual(['Lời 1', 'Lời 2', 'Lời 3'])
  // As on the web: likes, replies and reports stay on the page of all comments.
  expect(screen.queryByRole('button', { name: /Thích|Trả lời|Tùy chọn/ })).toBeNull()
  await fireEvent.press(link('Xem tất cả 4 bình luận'))
  expect(app.getPathnameWithParams()).toBe(`${PAGE}/binh-luan?chapter=7`)
})

it('không quá ba bình luận thì không có Xem tất cả', async () => {
  on(LIST, listOf(inChapter(3)))
  await open()
  expect(bodies()).toHaveLength(3)
  expect(screen.queryByRole('link', { name: /Xem tất cả/ })).toBeNull()
})

it('Xem tất cả tính cả trả lời', async () => {
  on(LIST, listOf([comment(1, { chapterN: 7, replies: [comment(11), comment(12), comment(13)] })]))
  await open()
  expect(bodies()).toEqual(['Lời 1'])
  expect(link('Xem tất cả 4 bình luận')).toBeOnTheScreen()
})

it('chưa có bình luận; không tải được thì báo và Thử lại, không nói "chưa có"', async () => {
  on(LIST, () => json({}, 400))
  await open()
  expect(screen.queryByText(/^Chưa có/)).toBeNull()
  expect(screen.getByText('Không tải được bình luận.')).toBeOnTheScreen()
  on(LIST, listOf([]))
  await press('Thử lại')
  await settle(100)
  expect(screen.getByText('Chưa có bình luận nào cho chương này.')).toBeOnTheScreen()
  expect(within(screen.getByLabelText('Bình luận mới của chương 7')).getByRole('button', { name: BOX })).toBeOnTheScreen()
})

it('viết: ô mở bảng có ô nhập và Gửi; xong thì bảng đóng, bình luận đứng đầu, đếm thêm', async () => {
  on(LIST, listOf(inChapter(3)))
  await open()
  await press(BOX)
  expect(modalOf(field())).not.toBeNull()
  await type('Hay')
  const answer = hold(SEND)
  await press('Gửi')
  // Not while it is being sent: nobody would see that it failed.
  await press('Đóng')
  expect(field()).toBeOnTheScreen()
  await act(async () => answer(accept('m1', { chapterN: 7 })({ body: { body: 'Hay' } })))
  await settle(100)
  expect(sent()).toEqual([{ body: 'Hay', chapterN: 7 }])
  expect(screen.queryByRole('button', { name: 'Gửi' })).toBeNull()
  expect(bodies()).toEqual(['Hay', 'Lời 1', 'Lời 2'])
  expect(link('Xem tất cả 4 bình luận')).toBeOnTheScreen()
  expect(count(LIST)).toBe(1)
})

it('lỗi: lời của máy chủ và chữ đã gõ còn trong bảng; đóng rồi mở lại vẫn còn chữ', async () => {
  on(LIST, listOf([]))
  await open()
  await press(BOX)
  await type('Xin chào')
  on(SEND, refuse(403, 'Bạn tạm thời không bình luận được tới 17:00 20/12/2026'))
  await press('Gửi')
  expect(modalOf(screen.getByText('Bạn tạm thời không bình luận được tới 17:00 20/12/2026'))).not.toBeNull()
  expect(jest.mocked(AccessibilityInfo.announceForAccessibility).mock.calls).toEqual([['Bạn tạm thời không bình luận được tới 17:00 20/12/2026']])
  expect(field().props.value).toBe('Xin chào')
  await press('Đóng')
  expect(button(BOX)).toHaveTextContent('Xin chào')
  await press(BOX)
  expect(field().props.value).toBe('Xin chào')
})

it('bàn phím mở ở màn thấp: trong bảng chỉ ô nhập co lại, sau phần nội dung trống', async () => {
  on(LIST, listOf([]))
  await open()
  await press(BOX)
  const panel = screen.getAllByLabelText(BOX).find((view) => view.props.role === 'dialog') as Node
  expect(onlyFieldShrinks(panel)).toBe(true)
  const [, content, footer] = panel.children as Node[]
  expect(styleOf(content).flexShrink).toBeGreaterThan(100 * Number(styleOf(footer).flexShrink))
})

it('dòng của trình đọc được dùng lại cho chương khác: chữ đang gõ không đi theo', async () => {
  on(LIST, listOf([...inChapter(1), comment(8, { chapterN: 8 })]))
  await open()
  await press(BOX)
  await type('về chương 7')
  await press('Đóng')
  await press('chương sau')
  await settle(100)
  expect(bodies()).toEqual(['Lời 8'])
  expect(button(BOX)).not.toHaveTextContent('về chương 7')
})

it('chữ theo màu của trình đọc, không theo theme', async () => {
  on(LIST, listOf(inChapter(4)))
  await open()
  const colours = [...texts(/./), 'Viết bình luận…'].flatMap((text) => screen.queryAllByText(text)).filter((node) => /Lời|Người|ngày|Xem tất cả|Viết/.test(String(node.children.join(''))))
    .map((node) => (StyleSheet.flatten(node.props.style) as { color?: string }).color)
  expect(colours.length).toBeGreaterThan(8)
  expect(new Set(colours)).toEqual(new Set([INK]))
})

it('viết ở màn mọi bình luận thì cuối chương cũng có khi quay lại', async () => {
  on(LIST, listOf(inChapter(4)))
  on(SEND, accept('m1', { chapterN: 7 }))
  await open()
  await fireEvent.press(link('Xem tất cả 4 bình luận'))
  await settle(100)
  await type('từ màn kia')
  await press('Gửi')
  await act(async () => router.back())
  await settle(100)
  expect(bodies()).toEqual(['từ màn kia', 'Lời 1', 'Lời 2'])
  expect(link('Xem tất cả 5 bình luận')).toBeOnTheScreen()
})

describe('chữ đã gõ ở cuối chương', () => {
  /** The rows of a reader that has two chapters, of which its list draws only the one in sight. */
  function TwoChapters() {
    const [n, setN] = useState(7)
    return <ScrollView><Button title={`tới chương ${15 - n}`} onPress={() => setN(15 - n)} />{n === 7 && <CommentList slug="mua-ha" n={7} color={INK} />}{n === 8 && <CommentList slug="mua-ha" n={8} color={INK} />}</ScrollView>
  }
  const openBoth = async () => {
    await stored('minhan')
    await renderRouter({ appDir: './app', overrides: { '(app)/truyen/[slug]/index': TwoChapters } }, { initialUrl: PAGE })
    await settle(100)
    await settle(100)
  }
  const go = async (n: number) => { await fireEvent.press(screen.getByText(`tới chương ${n}`)); await settle(100) }
  const box = () => button(BOX).children.map((text) => (typeof text === 'string' ? text : text.children.join(''))).join('')

  it('bị từ chối rồi đóng bảng, cuộn đi và quay lại: vẫn còn, chỉ ở chương đó; gửi được thì hết', async () => {
    on(LIST, listOf([]))
    on(SEND, refuse(403, 'Tài khoản đang bị cấm bình luận'))
    await openBoth()
    await press(BOX)
    await type('Hay quá')
    await press('Gửi')
    await press('Đóng')
    await go(8)
    expect(box()).toBe('Viết bình luận…')
    await go(7)
    expect(box()).toBe('Hay quá')
    on(SEND, accept('c-new', { chapterN: 7 }))
    await press(BOX)
    await press('Gửi')
    await go(8)
    await go(7)
    expect(box()).toBe('Viết bình luận…')
  })

  it('đăng xuất thì mất, người sau không thấy', async () => {
    on(LIST, listOf([]))
    await openBoth()
    await press(BOX)
    await type('Của An')
    await act(async () => { await signOut() })
    await screen.unmount()
    await openBoth()
    expect(box()).toBe('Viết bình luận…')
  })
})
