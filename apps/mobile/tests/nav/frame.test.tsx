import { count, json, notices, on, stored } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter, type RenderRouterResult } from 'expo-router/testing-library'
import { openBrowserAsync } from 'expo-web-browser'
import { FlatList } from 'react-native'
import { API_URL } from '@/api/url'
import { openHref } from '@/nav/href'
import { SubHeader } from '@/nav/SubHeader'
import { leaveApp, settle } from '../lists'

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }))

const Story = () => <SubHeader title="Kiếm Tâm" />
let app: RenderRouterResult
const open = async (initialUrl = '/') => {
  await stored('minhan')
  app = await renderRouter({ appDir: './app', overrides: { '(app)/truyen/[slug]/index': Story } }, { initialUrl })
  await settle()
}
const go = (href: string) => act(async () => openHref(href))
const press = (role: 'tab' | 'button' | 'link', name: string) => fireEvent.press(screen.getByRole(role, { name }))
/** How many screens lie on top of the first one. */
function depth(): number {
  let above = 0
  type State = ReturnType<typeof app.getRouterState>
  for (let state = app.getRouterState(); state; state = state.routes[state.index ?? 0].state as State) if (state.type === 'stack') above += state.routes.length - 1
  return above
}

describe('thanh dưới', () => {
  it('năm mục như web, đúng thứ tự, mục đang mở được đánh dấu', async () => {
    await open()
    const tabs = [['Trang chủ', '/'], ['Truyện tranh', '/truyen-tranh'], ['Truyện audio', '/truyen-audio'], ['Tủ truyện', '/tu-truyen'], ['Tôi', '/toi']]
    expect(screen.getAllByRole('tab').map((tab) => tab.children.map((child) => (typeof child === 'string' ? child : child.children.join(''))).at(-1))).toEqual(tabs.map(([name]) => name))
    for (const [name, path] of tabs) {
      await press('tab', name)
      expect(screen).toHavePathname(path)
      expect(screen.getAllByRole('tab', { selected: true })).toEqual([screen.getByRole('tab', { name })])
    }
  })

  it('chạm mục đang mở: màn đó cuộn lên đầu', async () => {
    await open()
    const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset')
    await press('tab', 'Trang chủ')
    // The router waits for the next frame.
    await settle(100)
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ offset: 0 }))
    scroll.mockRestore()
  })
})

describe('thanh trên', () => {
  it.each([[0, 'Thông báo', null], [1, 'Thông báo, 1 chưa đọc', '1'], [9, 'Thông báo, 9 chưa đọc', '9'], [10, 'Thông báo, 10 chưa đọc', '9+'], [120, 'Thông báo, 120 chưa đọc', '9+']])(
    'chuông hiện số chưa đọc, 9+ từ 10 trở lên: %i', async (unread, label, badge) => {
      on('GET /api/v1/me/notifications', () => json(notices(unread)))
      await open()
      const bell = screen.getByRole('button', { name: label })
      if (badge) expect(bell).toHaveTextContent(badge, { exact: true })
      else expect(bell).toHaveTextContent('', { exact: true })
      await fireEvent.press(bell)
      expect(screen).toHavePathname('/thong-bao')
    })

  it('không tải được số chưa đọc: chuông vẫn dùng được, không báo lỗi', async () => {
    on('GET /api/v1/me/notifications', () => json({}, 400))
    await open()
    expect(screen.getByRole('button', { name: 'Thông báo' })).toBeOnTheScreen()
    expect(screen.queryByText(/Không thực hiện được/)).toBeNull()
  })

  it('số trên chuông mới lại khi quay về sau một phút', async () => {
    await open()
    on('GET /api/v1/me/notifications', () => json(notices(2)))
    await go('/truyen/a')
    jest.setSystemTime(Date.now() + 61_000)
    await act(async () => router.back())
    await settle()
    expect(screen.getByRole('button', { name: 'Thông báo, 2 chưa đọc' })).toBeOnTheScreen()
  })

  describe('quay lại app', () => {
    const NOTICES = 'GET /api/v1/me/notifications'

    it('hơn 60 giây thì số trên chuông mới lại, sớm hơn thì không', async () => {
      await open()
      on(NOTICES, () => json(notices(2)))
      await leaveApp(50_000)
      expect(count(NOTICES)).toBe(1)
      await leaveApp(15_000)
      expect(count(NOTICES)).toBe(2)
      expect(screen.getByRole('button', { name: 'Thông báo, 2 chưa đọc' })).toBeOnTheScreen()
    })

    it('chuông của màn đang mở lo việc đó: một lời gọi, dù chuông của trang chủ còn ở dưới', async () => {
      await open()
      await go('/truyen/a')
      await leaveApp(3600_000)
      expect(count(NOTICES)).toBe(2)
    })

    it('màn đang mở không có chuông: chưa tải', async () => {
      await open()
      await go('/thong-bao')
      await leaveApp(3600_000)
      expect(count(NOTICES)).toBe(1)
    })
  })

  it('kính lúp mở Khám phá; nút sáng/tối đổi giao diện và nói đang ở chế độ nào', async () => {
    await open()
    const toggle = () => screen.getByRole('button', { name: 'Đổi sáng / tối' })
    const before = toggle().props.accessibilityState as { selected: boolean }
    await fireEvent.press(toggle())
    expect(toggle().props.accessibilityState).toMatchObject({ selected: !before.selected })
    await fireEvent.press(toggle())
    expect(toggle().props.accessibilityState).toMatchObject({ selected: before.selected })
    await press('button', 'Tìm kiếm')
    expect(screen).toHavePathname('/kham-pha')
  })

  it('màn con: "‹ tên" quay lại; mở thẳng từ ngoài thì về trang chủ', async () => {
    await open('/toi')
    await go('/truyen/a')
    await press('link', 'Kiếm Tâm')
    expect(screen).toHavePathname('/toi')
    await screen.unmount()

    await open('/truyen/a')
    expect(router.canGoBack()).toBe(false)
    await press('link', 'Kiếm Tâm')
    expect(screen).toHavePathname('/')
    expect(screen.getAllByRole('tab')).toHaveLength(5)
  })
})

describe('openHref', () => {
  it('mở màn trong app, giữ tham số; chạm đúp chỉ mở một lần, chạm lại sau đó thì mở được', async () => {
    await open()
    await go('/truyen/a?mode=listen')
    await go('/truyen/a?mode=listen')
    expect(app.getPathnameWithParams()).toBe('/truyen/a?mode=listen')
    expect(depth()).toBe(1)
    await act(async () => router.back())
    expect(screen).toHavePathname('/')
    await settle(600)
    await go('/truyen/a?mode=listen')
    expect(screen).toHavePathname('/truyen/a')
  })

  it('từ truyện này sang truyện khác: quay lại vẫn về truyện trước', async () => {
    await open()
    await go('/truyen/a')
    await go('/truyen/b')
    expect(depth()).toBe(2)
    await act(async () => router.back())
    expect(screen).toHavePathname('/truyen/a')
  })

  it('đường dẫn của một tab: về bộ tab đang có, không chồng thêm bộ nữa', async () => {
    await open()
    await go('/truyen/a')
    await go('/tu-truyen')
    expect(screen).toHavePathname('/tu-truyen')
    expect(depth()).toBe(0)
    await go('/')
    expect(screen).toHavePathname('/')
    await go('/toi')
    expect(screen).toHavePathname('/toi')
    expect(depth()).toBe(0)
  })

  it('đường dẫn của một tab khi app mở thẳng ở truyện: có bộ tab, đúng mục', async () => {
    await open('/truyen/a')
    await go('/tu-truyen')
    expect(screen).toHavePathname('/tu-truyen')
    expect(screen.getByRole('tab', { selected: true })).toBe(screen.getByRole('tab', { name: 'Tủ truyện' }))
  })

  it('trang chỉ có trên web: mở trình duyệt đúng địa chỉ; đường dẫn lạ: không làm gì', async () => {
    await open()
    await go('/thong-tin/bao-mat')
    await go('/thong-tin/bao-mat')
    expect(jest.mocked(openBrowserAsync).mock.calls).toEqual([[`${API_URL}/thong-tin/bao-mat`]])
    jest.mocked(openBrowserAsync).mockClear()
    await go('https://evil.com')
    await go('//evil.com')
    await go('javascript:alert(1)')
    expect(openBrowserAsync).not.toHaveBeenCalled()
    expect(screen).toHavePathname('/')
  })

  it('máy không mở được trình duyệt: không vỡ', async () => {
    await open()
    jest.mocked(openBrowserAsync).mockRejectedValueOnce(new Error('no browser'))
    await go('/thong-tin/bao-mat')
    expect(screen).toHavePathname('/')
  })
})
