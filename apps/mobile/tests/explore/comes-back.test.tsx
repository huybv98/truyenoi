import { AN, count, hold, json, offline, on, online, pageOf, stories } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { leaveApp, settle } from '../lists'
import { asked, open, press, scroll, scrolls, shown, STORIES } from './screen'

const HOUR = 3600_000
const ME = 'GET /api/v1/me'
const mature = stories(3).map((s, i) => ({ ...s, adult: i === 1 }))
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }))
const pages = () => asked().map((q) => q.page ?? '1')

describe('"Hiện truyện 18+" tắt trên web', () => {
  it('quay lại app: truyện 18+ mất ngay, cả khi danh sách mới chưa về; các tab khác cũng tải lại', async () => {
    on(ME, () => json({ ...AN, showAdult: true }))
    await open('/truyen-tranh', mature)
    await tab('Trang chủ')
    await settle(100)
    await tab('Truyện tranh')
    expect(shown()).toEqual([1, 2, 3])
    const [lists, homes] = [count(STORIES), count('GET /api/v1/home')]
    on(ME, () => json(AN))
    const answer = hold(STORIES)
    await leaveApp(5000)
    expect(shown()).toEqual([])
    await act(async () => answer(pageOf(mature.filter((s) => !s.adult))({ url: 'https://x.test/' })))
    await settle(100)
    expect(shown()).toEqual([1, 3])
    expect(count(STORIES)).toBe(lists + 1)
    expect(count('GET /api/v1/home')).toBe(homes + 1)
  })

  it('đổi bộ lọc trước khi app biết: danh sách cũ không ở lại trong lúc chờ danh sách mới', async () => {
    on(ME, () => json({ ...AN, showAdult: true }))
    await open('/truyen-tranh', mature)
    const me = hold(ME)
    await leaveApp(5000)
    const answer = hold(STORIES)
    await press('Dạng lưới')
    await settle(100)
    expect(shown()).toEqual([1, 2, 3])
    await act(async () => me(json(AN)))
    await settle(100)
    expect(shown()).toEqual([])
    await act(async () => answer(pageOf(mature.filter((s) => !s.adult))({ url: 'https://x.test/' })))
    await settle(100)
    expect(shown()).toEqual([1, 3])
  })

  it('không đổi gì: quay lại app không tải lại danh sách', async () => {
    await open('/truyen-tranh', mature)
    await leaveApp(5000)
    expect(count(ME)).toBe(2)
    expect(count(STORIES)).toBe(1)
  })
})

describe('danh sách cũ hơn một giờ', () => {
  const readTwo = async () => {
    await open('/truyen-tranh', stories(50))
    await scroll(4000)
    expect(pages()).toEqual(['1', '2', '3'])
  }

  it('quay lại app: tải lại từ trang 1; sớm hơn thì giữ nguyên chỗ đang xem', async () => {
    await readTwo()
    await leaveApp(HOUR - 60_000)
    expect(pages()).toHaveLength(3)
    const answer = hold(STORIES)
    const toTop = scrolls()
    const before = shown()
    await leaveApp(2 * 60_000)
    await settle(100)
    // The old ones until the new ones are here, where the person left them.
    expect(shown()).toEqual(before)
    expect(toTop()).toBe(0)
    // There at once, not only when as many pages as before are here.
    on(STORIES, () => new Promise(() => {}))
    await act(async () => answer(pageOf(stories(50, 101))({ url: 'https://x.test/' })))
    await settle(100)
    expect(pages().slice(0, 4)).toEqual(['1', '2', '3', '1'])
    expect(shown()).toContain(101)
    expect(shown()).not.toContain(1)
    expect(toTop()).toBe(1)
  })

  it('quay lại app lúc mất mạng: mọi trang đã tải còn nguyên, chỗ đang xem cũng vậy', async () => {
    await readTwo()
    const [before, toTop] = [shown(), scrolls()]
    offline()
    await leaveApp(HOUR + 1000)
    await settle(20_000)
    expect(shown()).toEqual(before)
    expect(toTop()).toBe(0)
    online()
    on(STORIES, pageOf(stories(5, 101)))
    await leaveApp(5000)
    await settle(100)
    expect(shown()).toEqual([101, 102, 103, 104, 105])
    expect(toTop()).toBe(1)
  })

  it('quay lại màn: cũng vậy; đang ở màn khác thì chưa tải', async () => {
    await open('/truyen-tranh')
    await tab('Tôi')
    await leaveApp(HOUR + 1000)
    await settle(100)
    expect(count(STORIES)).toBe(1)
    await tab('Truyện tranh')
    await settle(100)
    expect(count(STORIES)).toBe(2)
    await tab('Tôi')
    await tab('Truyện tranh')
    await settle(100)
    expect(count(STORIES)).toBe(2)
  })

  it('tải lại hỏng: giữ trang cũ, không hỏi liên tục, lần sau quay lại thì hỏi tiếp', async () => {
    await open('/truyen-tranh')
    offline()
    await leaveApp(HOUR + 1000)
    await settle(20_000)
    expect(shown()).toEqual([1, 2, 3])
    const tries = jest.mocked(fetch).mock.calls.length
    await settle(60_000)
    expect(jest.mocked(fetch).mock.calls).toHaveLength(tries)
    online()
    on(STORIES, pageOf(stories(1, 9)))
    await leaveApp(5000)
    await settle(100)
    expect(shown()).toEqual([9])
  })

  it('màn /kham-pha nằm dưới một truyện: tải lại khi quay về nó', async () => {
    await open('/kham-pha')
    await act(async () => router.push('/tim-kiem'))
    await leaveApp(HOUR + 1000)
    expect(count(STORIES)).toBe(1)
    await act(async () => router.back())
    await settle(100)
    expect(count(STORIES)).toBe(2)
  })
})
