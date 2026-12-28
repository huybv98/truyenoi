import { count, hold, json, offline, on, online, stored } from './server'
import { useQueryClient } from '@tanstack/react-query'
import { fireEvent, screen } from '@testing-library/react-native'
import type { StoryDetail } from '@truyenoi/api/types'
import { router } from 'expo-router'
import { hideAsync } from 'expo-router/build/utils/splash'
import { renderRouter } from 'expo-router/testing-library'
import * as SystemUI from 'expo-system-ui'
import { act } from 'react'
import { AccessibilityInfo } from 'react-native'
import { qk } from '@/api/queries'
import { useUnread } from '@/api/unread'
import { Text } from '@/ui/Text'
import { settle } from './lists'
import { at, heard, player, run, serveAudio } from './listen/screen'
import { noticePages, notice, NOTICES } from './me/screen'
import { at as chapterAt, publish, reads, text } from './reader/screen'
import { detail, press, serve, STORY } from './story/screen'

/** What throws while it is drawn. */
const mockBroken = new Set<string>()
const mockDraw = (name: string) => { if (mockBroken.has(name)) throw new Error(`${name} hỏng`) }
jest.mock('@/listen/MiniPlayer', () => {
  const { MiniPlayer } = jest.requireActual<typeof import('@/listen/MiniPlayer')>('@/listen/MiniPlayer')
  return { MiniPlayer: () => { mockDraw('MiniPlayer'); return <MiniPlayer /> } }
})
jest.mock('expo-router/build/utils/splash', () => ({ ...jest.requireActual('expo-router/build/utils/splash'), hideAsync: jest.fn() }))
jest.mock('@/nav/HomeHeader', () => ({ HomeHeader: () => { mockDraw('HomeHeader'); return null } }))

const Screen = () => { mockDraw('Màn'); return <Text>Màn này</Text> }
/** Cannot be drawn with 13 unread notices: a value that the bell of the screen below has loaded, and keeps. */
const Unlucky = () => { if (useUnread() === 13) throw new Error('13'); return <Text>Màn này</Text> }
/** The same with a story, which the page below shows. */
const UnluckyStory = () => { if (useQueryClient().getQueryData<StoryDetail>(qk.story('mua-ha'))?.title === '13') throw new Error('13'); return <Text>Màn này</Text> }
const start = async (initialUrl: string, route = '(app)/truyen/[slug]/index', drawn = Screen) => {
  await renderRouter({ appDir: './app', overrides: { [route]: drawn } }, { initialUrl })
  await settle(100)
}
const go = async (url: string) => { await act(async () => router.push(url as '/toi')); await run() }
const failed = () => expect(screen.getByRole('header', { name: 'Đã có lỗi xảy ra. Vui lòng thử lại.' })).toBeOnTheScreen()
const again = async () => { mockBroken.clear(); await press('Thử lại'); await settle(100) }

let log: jest.SpyInstance
beforeEach(() => { mockBroken.clear(); log = jest.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => log.mockRestore())

it('một màn hỏng khi đang nghe: báo lỗi tại chỗ, tiếng vẫn chạy, quay lại được; Thử lại dựng lại màn', async () => {
  await stored('minhan')
  serveAudio()
  await start(at(1))
  await run()
  await press('Phát')
  await run(5000)
  mockBroken.add('Màn')
  await go('/truyen/khac')
  failed()
  // Not swallowed: in development React Native shows a caught error on the phone too.
  expect(log.mock.calls.flat()).toContainEqual(expect.objectContaining({ message: 'Màn hỏng' }))
  expect(player()).toBeOnTheScreen()
  expect(heard()).toEqual([[expect.any(String), 5]])

  await press('Thử lại')
  failed()
  await again()
  expect(screen.getByText('Màn này')).toBeOnTheScreen()

  await act(async () => router.back())
  await settle(100)
  expect(screen).toHavePathname(at(1))
  expect(heard()).toHaveLength(1)
})

describe('màn hỏng vì một câu trả lời đã nhớ', () => {
  const unread = (n: number) => on(NOTICES, noticePages(() => Array.from({ length: n }, (_, i) => notice(i))))
  beforeEach(async () => { await stored('minhan'); unread(13) })

  it('Thử lại hỏi máy chủ lại, nên hết hỏng ngay lần bấm đầu', async () => {
    await start('/', undefined, Unlucky)
    await go('/truyen/khac')
    failed()
    unread(2)
    await again()
    expect(screen.getByText('Màn này')).toBeOnTheScreen()
  })

  it('Thử lại không động tới màn bên dưới: chữ đang gõ còn nguyên, chương đang mở không tải thêm lần nào', async () => {
    serve({ chapterCount: 8 })
    publish(text(3))
    await start(chapterAt(3), undefined, Unlucky)
    await settle(200)
    await go('/truyen/mua-ha/binh-luan?chapter=3')
    await fireEvent.changeText(screen.getByLabelText('Viết bình luận'), 'Đang gõ dở')
    await go('/truyen/khac')
    failed()
    const stories = count(STORY)
    const answer = hold(STORY)
    unread(2)
    await again()
    // It waits for the story, but not for ever.
    await settle(5000)
    expect(screen.getByText('Màn này')).toBeOnTheScreen()
    expect(count(STORY)).toBe(stories + 1)
    // Back before the story is here again.
    await act(async () => router.back())
    await settle(100)
    expect(screen.getByLabelText('Viết bình luận')).toHaveDisplayValue('Đang gõ dở')
    await act(async () => answer(json(detail({ chapterCount: 8 }))))
    await act(async () => router.back())
    await settle(100)
    expect(screen.getByText('Đoạn 1 của chương 3.')).toBeOnTheScreen()
    expect(reads()).toEqual([3])
  })

  describe('đó là truyện của màn bên dưới', () => {
    beforeEach(async () => {
      serve({ title: '13' })
      await start('/truyen/mua-ha', '(app)/truyen/[slug]/binh-luan', UnluckyStory)
      await go('/truyen/mua-ha/binh-luan')
      failed()
    })

    it('Thử lại đợi truyện mới về rồi mới dựng lại, nên bấm một lần là đủ', async () => {
      const answer = hold(STORY)
      const before = count(STORY)
      await press('Thử lại')
      await settle(2000)
      const waiting = screen.getByRole('button', { name: 'Đang kết nối' })
      expect(waiting).toBeDisabled()
      await fireEvent.press(waiting)
      expect(count(STORY)).toBe(before + 1)
      await act(async () => answer(json(detail())))
      await settle(2000)
      expect(screen.getByText('Màn này')).toBeOnTheScreen()
    })

    it('quay lại trong lúc nó đợi: không đọc lời báo lỗi ở màn khác', async () => {
      offline()
      await press('Thử lại')
      await act(async () => router.back())
      await settle(8000)
      expect(screen).toHavePathname('/truyen/mua-ha')
      expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalledWith('Vẫn chưa kết nối được.')
    })

    it('mất mạng: nút đợi vài giây rồi trở lại; có mạng thì bấm lại là được', async () => {
      offline()
      await press('Thử lại')
      await settle(3000)
      expect(screen.getByRole('button', { name: 'Đang kết nối' })).toBeDisabled()
      await settle(3000)
      failed()
      expect(screen.getByRole('button', { name: 'Thử lại' })).toBeEnabled()
      online()
      serve()
      await again()
      expect(screen.getByText('Màn này')).toBeOnTheScreen()
    })
  })
})

it('một tab hỏng: thanh dưới và các tab khác vẫn dùng được', async () => {
  await stored('minhan')
  mockBroken.add('Màn')
  await start('/toi', '(app)/(tabs)/toi')
  failed()
  await fireEvent.press(screen.getByRole('tab', { name: 'Trang chủ' }))
  expect(screen).toHavePathname('/')
  expect(screen.queryByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toBeNull()
  await fireEvent.press(screen.getByRole('tab', { name: 'Tôi' }))
  await again()
  expect(screen.getByText('Màn này')).toBeOnTheScreen()
})

it('màn của khách hỏng: báo lỗi, Thử lại dựng lại màn', async () => {
  mockBroken.add('Màn')
  await start('/dang-nhap', '(auth)/dang-nhap')
  failed()
  await again()
  expect(screen.getByText('Màn này')).toBeOnTheScreen()
})

it('thanh trên của các tab hỏng khi đang nghe: tiếng vẫn chạy, Thử lại dựng lại', async () => {
  await stored('minhan')
  serveAudio()
  await start(at(1))
  await run()
  await press('Phát')
  await run(5000)
  mockBroken.add('HomeHeader')
  await go('/')
  failed()
  expect(player()).toBeOnTheScreen()
  expect(heard()).toHaveLength(1)
  await again()
  expect(screen.getAllByRole('tab')).toHaveLength(5)
})

it('trình phát nhỏ hỏng: không hỏi lại người đăng nhập là ai, Thử lại dựng lại', async () => {
  await stored('minhan')
  mockBroken.add('MiniPlayer')
  await start('/truyen/x')
  failed()
  await again()
  expect(screen.getByText('Màn này')).toBeOnTheScreen()
  expect(count('GET /api/v1/me')).toBe(1)
})

it('giao diện hay phiên không dựng được: vẫn có lời báo, màn chờ được gỡ, Thử lại dựng cả app', async () => {
  await stored('minhan')
  const native = jest.spyOn(SystemUI, 'setBackgroundColorAsync').mockImplementation(() => { throw new Error('máy hỏng') })
  expect(hideAsync).not.toHaveBeenCalled()
  await start('/truyen/x')
  failed()
  expect(hideAsync).toHaveBeenCalled()
  native.mockRestore()
  await again()
  expect(screen.getByText('Màn này')).toBeOnTheScreen()
})
