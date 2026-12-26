import { AN, BINH, count, hold, json, offline, on, requests, SETTINGS } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { ACCENT_KEY, THEME_KEY } from '@truyenoi/api/theme'
import type { BlockedUser, Me, NotifySettings } from '@truyenoi/api/types'
import { openBrowserAsync } from 'expo-web-browser'
import { kv } from '@/api/storage'
import { API_URL } from '@/api/url'
import { leaveApp, settle } from '../lists'
import { back, go } from '../reader/text-screen'
import { button, link, open, press } from '../story/screen'
import { changePerson, FAILED } from './screen'

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }))

const ME = 'GET /api/v1/me'
const READ = 'GET /api/v1/me/notify-settings'
const SAVE = 'PUT /api/v1/me/notify-settings'
const BLOCKS = 'GET /api/v1/me/blocks'
const PREVIEW = 'GET /api/v1/me/delete-preview'
const NOT_FOUND = { error: { code: 'NOT_FOUND', message: 'Không tìm thấy' } }

const as = (own: Partial<Me>) => on(ME, () => json({ ...AN, ...own }))
const label = (node: ReturnType<typeof screen.getByText>) => (node.props.accessibilityLabel as string | undefined) ?? within(node).getAllByText(/./).map((text) => text.children.join('')).join(' ')
const tap = async (name: string | RegExp) => { await fireEvent.press(link(name)); await settle(600) }
const opened = () => jest.mocked(openBrowserAsync).mock.calls.map(([url]) => url.replace(API_URL, ''))
const sent = (route: string) => requests.filter((r) => r.route === route).map((r) => r.body as unknown)

beforeEach(() => jest.useFakeTimers())
afterEach(() => { kv.remove(THEME_KEY); kv.remove(ACCENT_KEY) })

describe('mục của màn Tôi', () => {
  const START = ['Sửa hồ sơ', 'Tủ truyện', 'Thông báo']
  const END = ['Người đã chặn', 'Trợ giúp và chính sách']
  it.each<[Me['role'], string, string[], string[]]>([
    ['reader', 'Độc giả', ['Đăng ký làm tác giả'], ['/toi/dang-ky-tac-gia']],
    ['author', 'Tác giả', ['Khu tác giả'], ['/tac-gia']],
    ['mod', 'Điều hành viên', ['Đăng ký làm tác giả', 'Kiểm duyệt'], ['/toi/dang-ky-tac-gia', '/quan-tri']],
    ['admin', 'Quản trị viên', ['Khu tác giả', 'Quản trị'], ['/tac-gia', '/quan-tri']],
  ])('mục theo vai trò: %s thấy đúng mục của mình, đều mở web', async (role, name, own, pages) => {
    as({ role })
    await open('/toi')
    expect(screen.getAllByRole('link').map(label)).toEqual([...START, ...own, ...END])
    expect(screen.getByRole('header', { name: AN.name })).toBeOnTheScreen()
    expect(screen.getByText(AN.email)).toBeOnTheScreen()
    expect(screen.getByText(name)).toBeOnTheScreen()
    for (const item of [...own, 'Trợ giúp và chính sách']) await tap(item)
    expect(opened()).toEqual([...pages, '/thong-tin/huong-dan'])
    expect(screen).toHavePathname('/toi')
  })

  it('mục trong app mở đúng màn', async () => {
    on('GET /api/v1/me/library', () => json([]))
    on(BLOCKS, () => json([]))
    for (const [item, path] of [['Sửa hồ sơ', '/toi/ho-so'], ['Thông báo', '/thong-bao'], ['Người đã chặn', '/toi/da-chan'], ['Tủ truyện', '/tu-truyen']]) {
      await open('/toi')
      await tap(item)
      expect(screen).toHavePathname(path)
      await screen.unmount()
    }
    expect(opened()).toEqual([])
  })

  it('không có mục nào về 18+ hay trả tiền, kể cả khi tài khoản đang bật truyện 18+', async () => {
    as({ showAdult: true, role: 'author' })
    on(BLOCKS, () => json([]))
    on(PREVIEW, () => json({ stories: 2 }))
    for (const url of ['/toi', '/toi/ho-so', '/toi/da-chan', '/toi/xoa-tai-khoan']) {
      await open(url)
      expect(screen).toHavePathname(url)
      expect(screen.queryByText(/18|người lớn|trưởng thành|vip|(?<!\p{L})xu(?!\p{L})|coin|mua|nạp|thanh toán|gói|trả phí|miễn phí/iu)).toBeNull()
      expect(screen.queryByLabelText(/18/)).toBeNull()
      await screen.unmount()
    }
  })

  it('cuối màn có số phiên bản', async () => {
    await open('/toi')
    expect(screen.getByText('Phiên bản 0.1.0')).toBeOnTheScreen()
  })
})

it('Giao diện: chế độ và màu nhấn đổi ngay và được nhớ', async () => {
  await open('/toi')
  const on = (name: string) => button(name).props.accessibilityState as object
  expect(on('Theo hệ thống')).toMatchObject({ selected: true })
  expect(on('Chàm')).toMatchObject({ selected: true })
  await press('Tối')
  await press('Cam đất')
  expect(on('Tối')).toMatchObject({ selected: true })
  expect(on('Theo hệ thống')).toMatchObject({ selected: false })
  expect(on('Cam đất')).toMatchObject({ selected: true })
  expect(on('Chàm')).toMatchObject({ selected: false })
  expect([kv.get(THEME_KEY), kv.get(ACCENT_KEY)]).toEqual(['dark', 'amber'])
})

describe('cài đặt thông báo', () => {
  const MAIL = /^Email tóm tắt mỗi ngày/
  const mail = () => screen.getByRole('switch', { name: MAIL })
  const kind = (name: string) => screen.getByRole('checkbox', { name })
  const state = (node: ReturnType<typeof mail>) => node.props.accessibilityState as { checked: boolean; disabled: boolean }
  const checked = () => ['Chương mới', 'Trả lời bình luận', 'Hệ thống'].map((name) => state(kind(name)).checked)
  const have = (own: Partial<NotifySettings>) => on(READ, () => json({ ...SETTINGS, ...own }))
  const toggle = async (node: ReturnType<typeof mail>) => { await fireEvent.press(node); await settle() }

  it('mỗi công tắc chỉ chạy sau khi máy chủ đã lưu, và chỉ gửi phần đã đổi', async () => {
    have({ kinds: ['new_chapter', 'system'] })
    await open('/toi')
    expect(checked()).toEqual([true, false, true])
    expect(state(mail()).checked).toBe(false)
    expect(screen.getByText(`Gửi tới ${AN.email} khi có thông báo chưa đọc.`)).toBeOnTheScreen()

    let answer = hold(SAVE)
    await toggle(kind('Trả lời bình luận'))
    expect(checked()).toEqual([true, false, true])
    // Nothing else can be changed meanwhile: its answer would carry this one's old value.
    expect([kind('Hệ thống'), mail()].map((node) => state(node).disabled)).toEqual([true, true])
    await act(async () => answer(json(SETTINGS)))
    await settle()
    expect(checked()).toEqual([true, true, true])

    answer = hold(SAVE)
    await toggle(mail())
    expect(state(mail()).checked).toBe(false)
    await act(async () => answer(json({ ...SETTINGS, emailDigest: true })))
    await settle()
    expect(state(mail()).checked).toBe(true)

    on(SAVE, () => json({ ...SETTINGS, kinds: ['reply', 'system'], emailDigest: true }))
    await toggle(kind('Chương mới'))
    expect(checked()).toEqual([false, true, true])
    expect(sent(SAVE)).toEqual([{ kinds: ['new_chapter', 'reply', 'system'] }, { emailDigest: true }, { kinds: ['reply', 'system'] }])
  })

  it('lưu lỗi: công tắc đứng yên, báo lý do của máy chủ', async () => {
    await open('/toi')
    on(SAVE, () => json({ error: { code: 'EMAIL_UNVERIFIED', message: 'Email chưa được xác minh' } }, 409))
    await toggle(mail())
    expect(state(mail())).toMatchObject({ checked: false, disabled: false })
    expect(screen.getByText('Email chưa được xác minh')).toBeOnTheScreen()
  })

  it('câu trả lời cũ của lần tải tới sau khi lưu: không kéo công tắc về chỗ cũ', async () => {
    await open('/toi')
    const older = hold(READ)
    await leaveApp(120_000)
    on(SAVE, () => json({ ...SETTINGS, kinds: ['reply', 'system'] }))
    await toggle(kind('Chương mới'))
    expect(checked()).toEqual([false, true, true])
    await act(async () => older(json(SETTINGS)))
    await settle()
    expect(checked()).toEqual([false, true, true])
  })

  it('máy chủ không gửi được email: không có dòng email, vẫn có Nhận về; không gửi được cho app: không có dòng thông báo trên máy', async () => {
    have({ emailAvailable: false, emailVerified: false })
    await open('/toi')
    expect(screen.queryByText(/Email/)).toBeNull()
    expect(screen.queryByRole('link', { name: 'Đặt lại mật khẩu' })).toBeNull()
    expect(checked()).toEqual([true, true, true])
    expect(screen.queryByText(/thiết bị này/)).toBeNull()
  })

  it('email chưa xác minh: khóa công tắc, chỉ đường đặt lại mật khẩu trên web; đang bật thì vẫn tắt được', async () => {
    have({ emailVerified: false })
    await open('/toi')
    expect(state(mail()).disabled).toBe(true)
    expect(screen.getByText('Email chưa được xác minh. Đặt lại mật khẩu qua email một lần để xác minh.')).toBeOnTheScreen()
    await tap('Đặt lại mật khẩu')
    expect(opened()).toEqual(['/quen-mat-khau'])
    have({ emailVerified: false, emailDigest: true })
    await leaveApp(120_000)
    expect(state(mail())).toMatchObject({ checked: true, disabled: false })
  })

  it('tải lỗi: phần còn lại của màn vẫn dùng được, Thử lại tải lại', async () => {
    on(READ, () => json(NOT_FOUND, 404))
    await open('/toi')
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(link('Sửa hồ sơ')).toBeOnTheScreen()
    have({})
    await press('Thử lại')
    expect(checked()).toEqual([true, true, true])
  })
})

describe('Người đã chặn', () => {
  const blocked = (id: string, name: string, avatarUrl: string | null = null): BlockedUser => ({ id, name, avatarUrl, blockedAt: '2026-12-23T00:00:00.000Z' })
  const UNBLOCK = (id: string) => `DELETE /api/v1/me/blocks/${id}`
  const names = () => screen.queryAllByTestId('blocked-row').map((row) => within(row).getAllByText(/^Người/)[0].children.join(''))
  let all: BlockedUser[]
  beforeEach(() => {
    all = [blocked('u1', 'Người Một', 'https://tep.test/a.webp'), blocked('u2', 'Người Hai')]
    on(BLOCKS, () => json(all))
    for (const id of ['u1', 'u2']) on(UNBLOCK(id), () => { all = all.filter((user) => user.id !== id); return new Response(null, { status: 204 }) })
  })

  it('danh sách, bỏ chặn, trạng thái rỗng; mọi thứ ẩn người đó tải lại', async () => {
    await open('/')
    await go('/toi/da-chan')
    expect(names()).toEqual(['Người Một', 'Người Hai'])
    const home = count('GET /api/v1/home')
    await press('Bỏ chặn Người Một')
    expect(names()).toEqual(['Người Hai'])
    await press('Bỏ chặn Người Hai')
    expect(names()).toEqual([])
    expect(screen.getByText('Bạn chưa chặn ai.')).toBeOnTheScreen()
    await back()
    expect(count('GET /api/v1/home')).toBeGreaterThan(home)
  })

  it('bỏ chặn lỗi: người đó vẫn còn trong danh sách, có báo', async () => {
    await open('/toi/da-chan')
    on(UNBLOCK('u1'), () => json({}, 500))
    await press('Bỏ chặn Người Một')
    expect(names()).toEqual(['Người Một', 'Người Hai'])
    expect(screen.getByText('Có lỗi xảy ra, vui lòng thử lại')).toBeOnTheScreen()
    expect(button('Bỏ chặn Người Một').props.accessibilityState).toMatchObject({ disabled: false })
  })

  it('đã bỏ chặn mà tải lại lỗi: người đó không hiện lại', async () => {
    await open('/toi/da-chan')
    on(BLOCKS, () => json(NOT_FOUND, 404))
    await press('Bỏ chặn Người Một')
    expect(names()).toEqual(['Người Hai'])
  })

  it('một người máy đọc không được: những người khác vẫn hiện', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    on(BLOCKS, () => json([{ id: 'x' }, ...all]))
    await open('/toi/da-chan')
    expect(names()).toEqual(['Người Một', 'Người Hai'])
  })

  it('tải lỗi: thẻ lỗi, Thử lại', async () => {
    on(BLOCKS, () => json(NOT_FOUND, 404))
    await open('/toi/da-chan')
    expect(screen.queryByText('Bạn chưa chặn ai.')).toBeNull()
    on(BLOCKS, () => json(all))
    await press('Thử lại')
    await settle(1500)
    expect(names()).toEqual(['Người Một', 'Người Hai'])
  })
})

it('hai người dùng một máy: người sau không thấy cài đặt và danh sách chặn của người trước', async () => {
  on(READ, ({ cookie }) => json({ ...SETTINGS, kinds: cookie?.includes('minhan') ? ['reply'] : ['system'] }))
  await open('/toi')
  await changePerson()
  await go('/toi')
  expect(screen.getByRole('header', { name: BINH.name })).toBeOnTheScreen()
  expect(screen.queryByText(AN.email)).toBeNull()
  expect((screen.getByRole('checkbox', { name: 'Trả lời bình luận' }).props.accessibilityState as { checked: boolean }).checked).toBe(false)
})

it('Đăng xuất: một lần chạm, mất mạng vẫn ra', async () => {
  await open('/toi')
  offline()
  await press('Đăng xuất')
  expect(screen).toHavePathname('/dang-nhap')
  expect(screen.queryByText(FAILED)).toBeNull()
})
