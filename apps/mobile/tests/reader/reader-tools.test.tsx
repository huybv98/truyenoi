import { AN, count, hold, json, on, requests, stored } from '../server'
import { atTop, readTo, rest, swipe, VIEW } from './phone'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { RBG } from '@truyenoi/api/reader-settings'
import type { TextSettings } from '@truyenoi/api/types'
import { router } from 'expo-router'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { signOut } from '@/api/auth'
import { kv } from '@/api/storage'
import { comment, LIST, listOf } from '../comments/screen'
import { depth } from '../depth'
import { layOut, settle } from '../lists'
import { button, chapter, CHAPTERS, open, PAGE, press, serve } from '../story/screen'
import { modalOf } from '../ui/wrapper'
import { at, GET, progress, publish, reads, refused, saved, text, TOTAL } from './screen'
import { long, serveReader, read, go, back, page, tap, twice, tools, sizeOf } from './text-screen'

// How many ask the phone to stay awake.
let mockAwake = 0
jest.mock('expo-keep-awake', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return { useKeepAwake: () => useEffect(() => { mockAwake++; return () => { mockAwake-- } }, []) }
})

const HINT = 'Chạm 2 lần để mở menu'

beforeEach(() => {
  jest.useFakeTimers()
  kv.set('truyen-reader-hint', '1')
})
afterEach(() => jest.useRealTimers())

describe('công cụ', () => {
  it('chạm 2 lần hiện/ẩn công cụ; TalkBack có nút riêng để hiện', async () => {
    kv.remove('truyen-reader-hint')
    serveReader()
    const app = await read(at(1))
    expect(screen.getByText(HINT, { includeHiddenElements: true })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Mục lục' })).toBeNull()
    // One tap, or two that are far apart, do nothing.
    await tap()
    await settle(400)
    await tap()
    await settle(400)
    expect(screen.queryByRole('button', { name: 'Mục lục' })).toBeNull()
    await twice()
    expect(button('Mục lục')).toBeOnTheScreen()
    expect(screen.getByText(`Chương 1/${TOTAL} · 13%`)).toBeOnTheScreen()
    expect(screen.queryByText(HINT, { includeHiddenElements: true })).toBeNull()
    await twice()
    expect(screen.queryByRole('button', { name: 'Mục lục' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Hiện công cụ' })).toBeNull()
    await app.unmount()

    kv.remove('truyen-reader-hint')
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
    await read(at(1))
    // A screen reader takes the double tap for itself.
    expect(screen.queryByText(HINT, { includeHiddenElements: true })).toBeNull()
    await press('Hiện công cụ')
    expect(button('Mục lục')).toBeOnTheScreen()
    await press('Ẩn công cụ')
    expect(screen.queryByRole('button', { name: 'Mục lục' })).toBeNull()
    jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValue(false)
  })

  it('tên chương và phần trăm theo chương đang ở mép trên', async () => {
    serveReader()
    await read(at(1))
    await readTo(/^Chương 2: Tên 2$/)
    await twice()
    expect(screen.getByText(`Chương 2/${TOTAL} · 25%`)).toBeOnTheScreen()
    await press('Bình luận')
    expect(screen.getByText(/ · Chương 2$/)).toBeOnTheScreen()
  })

  it('Quay lại rời trình đọc; mở từ liên kết ngoài thì về trang truyện', async () => {
    serveReader()
    await open()
    await go(at(1))
    await tools('Quay lại')
    await settle(200)
    expect(screen).toHavePathname(PAGE)
  })

  it('đổi cỡ chữ, phông, giãn dòng: đoạn ở mép trên đứng yên, không gửi chỗ khác', async () => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.4 } })
    on('PUT /api/v1/me/reader-settings', ({ body }) => json(body))
    await read(at(3, '?tiep=1'))
    await swipe(130)
    await settle(2000)
    const before = atTop()
    const place = progress().at(-1)
    const sent = progress().length
    const size = sizeOf(/^Đoạn 2\d\. /)
    await tools('Chữ và màu')
    for (let i = 0; i < 6; i++) await press('Tăng cỡ chữ')
    await rest(1000)
    expect(sizeOf(/^Đoạn 2\d\. /)).toBeCloseTo((size / 18) * 24, 3)
    expect(atTop().words).toBe(before.words)
    expect(atTop().frac).toBeCloseTo(before.frac, 1)
    await fireEvent.press(screen.getByText('Không chân'))
    await fireEvent.press(screen.getByText('Rộng'))
    await rest(1000)
    expect(atTop().words).toBe(before.words)
    expect(atTop().frac).toBeCloseTo(before.frac, 1)
    await settle(3000)
    expect(progress().slice(sent).every(([n, offset]) => n === 3 && Math.abs(offset - place![1]) <= 0.01)).toBe(true)
    expect(reads()).toEqual([3])
  })

  it('màu nền của trình đọc cho trang, chữ và thanh công cụ; nút nền tối nhớ nền sáng cũ', async () => {
    const textSettings: TextSettings = { fontSize: 18, font: 'serif', lineHeight: 1.8, bg: 'green', width: 'md' }
    on('GET /api/v1/me', () => json({ ...AN, readerSettings: { text: textSettings, updatedAt: '2026-12-01T00:00:00.000Z' } }))
    on('PUT /api/v1/me/reader-settings', ({ body }) => json(body))
    serveReader()
    await read(at(1))
    const colours = () => [page(), screen.getAllByText(/^Đoạn 1\. /)[0], screen.getByText('Mục lục')].map((node) => { const { backgroundColor, color } = StyleSheet.flatten(node.props.style) as { backgroundColor?: string; color?: string }; return backgroundColor ?? color })
    const of = (bg: TextSettings['bg']) => [RBG[bg].bg, RBG[bg].fg, RBG[bg].fg]
    await twice()
    expect(colours()).toEqual(of('green'))
    await press('Nền tối')
    expect(colours()).toEqual(of('black'))
    await press('Nền sáng')
    expect(colours()).toEqual(of('green'))
    expect(reads()).toEqual([1])
  })

  it('Báo lỗi gửi cho chương đang đọc, mỗi lần mở là một tờ mới', async () => {
    serveReader()
    const REPORT = `${GET(2).replace('GET', 'POST')}/reports`
    on(REPORT, saved)
    await read(at(1))
    await readTo(/^Chương 2: Tên 2$/)
    await tools('Báo lỗi')
    await press('Gửi báo lỗi')
    expect(screen.getByText('Chọn một lý do')).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByRole('radio')[0])
    await press('Gửi báo lỗi')
    expect(count(REPORT)).toBe(1)
    expect(screen.getByText(/^Đã gửi báo lỗi chương 2\./)).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' })[0])
    await press('Báo lỗi')
    expect(screen.getByText('Chương 2 gặp lỗi gì?')).toBeOnTheScreen()
  })

  it('nút Back của máy đóng tờ đang mở trước, rồi mới rời trình đọc', async () => {
    serveReader()
    await open()
    await go(at(1))
    await tools('Chữ và màu')
    const sheet = modalOf(screen.getByText('Cỡ chữ'))!
    await fireEvent(sheet, 'requestClose')
    await settle(200)
    expect(screen.queryByText('Cỡ chữ')).toBeNull()
    expect(screen).toHavePathname(at(1))
    await back()
    expect(screen).toHavePathname(PAGE)
  })

  it('màn sáng khi một chương đang mở và ở trước; rời đi thì thôi', async () => {
    serveReader()
    const answer = hold(GET(1))
    await open()
    await go(at(1))
    expect(mockAwake).toBe(0)
    answer(json(long(1)))
    await rest(500)
    expect(mockAwake).toBe(1)
    await tools('Bình luận')
    expect(mockAwake).toBe(0)
    await back()
    expect(mockAwake).toBe(1)
    await back()
    expect(mockAwake).toBe(0)
  })
})

describe('mục lục', () => {
  const MANY = 3000
  const list = () => screen.getByTestId('toc-list')
  const shown = () => sheet().getAllByRole('button', { name: /^Chương \d+:/ }).map((row) => Number(/\d+/.exec(within(row).getByText(/^Chương/).children.join(''))?.[0]))
  const pages = () => requests.filter(({ route }) => route === CHAPTERS).map(({ url }) => Number(new URL(url).searchParams.get('page')))
  const sheet = () => within(modalOf(screen.getByRole('header', { name: 'Mục lục' }))!)
  const openToc = async () => { await tools('Mục lục'); await rest(1000) }
  const pick = async (name: RegExp) => { await layOut(list(), { height: VIEW, cell: 44 }); await fireEvent.press(sheet().getByRole('button', { name })); await rest(1000) }

  it('3.000 chương: mở ở chương đang đọc, tải thêm hai phía', async () => {
    serveReader({ chapterCount: MANY })
    on(CHAPTERS, ({ url }) => {
      const p = Number(new URL(url).searchParams.get('page'))
      return json({ items: Array.from({ length: 50 }, (_, i) => chapter((p - 1) * 50 + i + 1)), page: p, pageSize: 50, total: MANY, hasMore: p < 60 })
    })
    publish(text(1204, { nextN: null }))
    await read(at(1204))
    await openToc()
    // Before the list knows any size: it does not come from the top.
    expect(shown()[0]).toBe(1204)
    expect(sheet().getByRole('button', { name: /^Chương 1204:/, selected: true })).toBeOnTheScreen()
    await layOut(list(), { height: VIEW, cell: 44, y: 3 * 44 })
    expect(pages().slice(0, 2)).toEqual([25, 24])
    // Jest does not move the list as the phone does when rows come above: go to where chapter 1204 is now.
    const above = () => 50 * (25 - Math.min(...pages()))
    await layOut(list(), { height: VIEW, cell: 44, y: (above() + 3) * 44 })
    expect(shown()).toEqual(expect.arrayContaining([1200, 1201, 1204]))
    await layOut(list(), { height: VIEW, cell: 44, y: (above() + 45) * 44 })
    expect(pages()).toContain(26)
    expect(new Set(pages()).size).toBe(pages().length)
    expect(shown()).toEqual(shown().toSorted((a, b) => a - b))
  })

  it('chọn chương đang đọc hay đã nối: về đầu chương đó, không tải lại', async () => {
    serveReader()
    await read(at(1))
    await readTo(/^Chương 2: Tên 2$/)
    await swipe(5 * VIEW)
    await openToc()
    await pick(/^Chương 2:/)
    expect(atTop().words).toBe('Chương 2: Tên 2')
    await openToc()
    await pick(/^Chương 1:/)
    expect(atTop()).toMatchObject({ words: 'Chương 1: Tên 1', y: 0 })
    expect(reads().filter((n) => n < 3)).toEqual([1, 2])
    await settle(3000)
    expect(progress().at(-1)).toEqual([1, 0])
  })

  it('về đầu một chương đã nối, rồi bình luận của chương trước mới tới: chữ không bị đẩy đi', async () => {
    serveReader()
    await read(at(1))
    const answer = hold(LIST)
    await readTo(/^Chương 2: Tên 2$/)
    await openToc()
    await pick(/^Chương 2:/)
    const y = atTop().y
    answer(listOf([1, 2, 3].map((n) => comment(n, { chapterN: 1 })))({ url: 'http://x/?chapter=1' }))
    await rest(500)
    expect(atTop().words).toBe('Chương 2: Tên 2')
    expect(atTop().frac).toBeLessThan(0.05)
    expect(atTop().y).toBeGreaterThan(y)
  })

  it('chọn chương khác: mở ở đầu, bỏ chỗ đã lưu; Back rời trình đọc', async () => {
    serveReader({ viewer: { readChapter: 3, readOffset: 0.5 } })
    const app = await open()
    await go(at(3, '?tiep=1'))
    const screens = depth(app)
    await openToc()
    await pick(/^Chương 7:/)
    expect(atTop()).toMatchObject({ words: 'Chương 7: Tên 7', y: 0 })
    expect(screen).toHavePathname(at(7))
    // Back to one that this visit has loaded: from its top, and not counted again.
    await openToc()
    await pick(/^Chương 3:/)
    expect(atTop()).toMatchObject({ words: 'Chương 3: Tên 3', y: 0 })
    expect(reads()).toEqual([3, 7])
    expect(depth(app)).toBe(screens)
    await back()
    expect(screen).toHavePathname(PAGE)
  })

  it('đi tới số chương; số không hợp lệ thì báo', async () => {
    serveReader()
    await read(at(1))
    await openToc()
    const field = sheet().getByLabelText('Số chương')
    for (const wrong of ['0', '9', '2.5', 'x', '']) {
      await fireEvent.changeText(field, wrong)
      await fireEvent.press(sheet().getByRole('button', { name: 'Đi' }))
      expect(sheet().getByText(`Nhập số từ 1 đến ${TOTAL}`)).toBeOnTheScreen()
    }
    await fireEvent.changeText(field, '6')
    await fireEvent.press(sheet().getByRole('button', { name: 'Đi' }))
    await rest(1000)
    expect(atTop().words).toBe('Chương 6: Tên 6')
    expect(reads()).toEqual([1, 6])
  })

  it('danh sách lỗi có Thử lại', async () => {
    serveReader()
    await read(at(1))
    on(CHAPTERS, refused(400))
    await openToc()
    expect(sheet().getByText('Không tải được danh sách chương.')).toBeOnTheScreen()
    serve()
    await fireEvent.press(sheet().getByRole('button', { name: 'Thử lại' }))
    await rest(500)
    expect(sheet().getByRole('button', { name: /^Chương 1:/ })).toBeOnTheScreen()
  })
})

it('cài đặt đọc: tờ Chữ và màu gửi bản sửa sau 1 giây, đổi chương không mất bản chờ gửi', async () => {
  const PUT = 'PUT /api/v1/me/reader-settings'
  serveReader()
  on(PUT, ({ body }) => json(body))
  await read(at(1))
  await tools('Chữ và màu')
  await press('Tăng cỡ chữ')
  await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' })[0])
  await act(async () => router.setParams({ n: '6' }))
  await rest(500)
  expect(count(PUT)).toBe(0)
  await rest(1000)
  expect(count(PUT)).toBe(1)
  expect(requests.find(({ route }) => route === PUT)?.body).toMatchObject({ text: { fontSize: 19 } })
  expect(sizeOf(/^Đoạn 1\. /)).toBeCloseTo(19 * 1.3, 3)
})

it('app nạp kho cài đặt đọc ngay khi mở: đăng xuất xóa bản trên máy dù chưa mở trình đọc nào', async () => {
  serveReader()
  kv.set('truyen-reader-text', JSON.stringify({ fontSize: 28, owner: 'minhan' }))
  await stored('minhan')
  await open('/')
  await act(async () => { await signOut() })
  expect(kv.get('truyen-reader-text')).toBeNull()
})
