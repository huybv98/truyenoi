import { AN, count, hold, json, offline, on, requests, session, unauthenticated } from '../server'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import * as WebBrowser from 'expo-web-browser'
import { AccessibilityInfo, TextInput } from 'react-native'
import { signOut } from '@/api/auth'

const SIGN_IN = 'POST /api/auth/sign-in/email'
const SIGN_UP = 'POST /api/auth/sign-up/email'
const RESET = 'POST /api/auth/request-password-reset'

const open = async (initialUrl = '/dang-nhap') => { await renderRouter('./app', { initialUrl }); await screen.findByLabelText('Email') }
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => fireEvent.press(button(name))
const link = (name: string) => fireEvent.press(screen.getByRole('link', { name }))
const fill = async (values: Record<string, string>) => {
  for (const [label, value] of Object.entries(values)) await fireEvent.changeText(screen.getByLabelText(label), value)
}
const said = () => jest.mocked(AccessibilityInfo.announceForAccessibility).mock.calls.map(([text]) => text)
const bodies = (route: string) => requests.filter((r) => r.route === route).map((r) => r.body)
const refused = (status: number, code: string, message = 'English text') => () => json({ code, message }, status)

describe('đăng nhập', () => {
  const account = { Email: AN.email, 'Mật khẩu': 'mat-khau' }

  it('đăng nhập đúng: vào app; email được bỏ khoảng trắng hai đầu', async () => {
    await open()
    await fill({ ...account, Email: ` ${AN.email} ` })
    await press('Đăng nhập')
    await screen.findByText('Xin chào, Minh An')
    expect(bodies(SIGN_IN)).toEqual([{ email: AN.email, password: 'mat-khau' }])
  })

  it.each([
    ['sai mật khẩu', refused(401, 'INVALID_EMAIL_OR_PASSWORD'), 'Email hoặc mật khẩu không đúng.'],
    ['tài khoản bị khóa', refused(403, 'ACCOUNT_BANNED'), 'Tài khoản này đã bị khóa do vi phạm quy định. Nếu cho là nhầm lẫn, hãy liên hệ quản trị viên.'],
    ['thử quá nhiều lần', refused(429, ''), 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.'],
    ['email không hợp lệ', refused(400, 'INVALID_EMAIL'), 'Email không hợp lệ.'],
    ['server lỗi', () => new Response('<html>', { status: 502 }), 'Có lỗi xảy ra, vui lòng thử lại'],
  ])('%s: hiện câu như web, đọc cho trình đọc màn hình, giữ chữ đã gõ, gửi lại được', async (_, answer, text) => {
    on(SIGN_IN, answer)
    await open()
    await fill(account)
    await press('Đăng nhập')
    await screen.findByText(text)
    expect(said()).toEqual([text])
    expect(screen.getByLabelText('Email')).toHaveDisplayValue(AN.email)
    expect(button('Đăng nhập')).toBeEnabled()

    // The same error twice is announced twice.
    await press('Đăng nhập')
    await waitFor(() => expect(said()).toEqual([text, text]))
  })

  it.each([
    ['không kèm phiên', () => on(SIGN_IN, () => json({ ok: true }))],
    ['phiên không dùng được', () => on('GET /api/v1/me', unauthenticated)],
  ])('máy chủ nhận nhưng %s: biểu mẫu báo lỗi và đọc nó; lần sau vào được thì không còn báo', async (_, answer) => {
    answer()
    await open()
    await fill(account)
    await press('Đăng nhập')
    await screen.findByText('Không đăng nhập được. Thử lại.')
    expect(said()).toEqual(['Không đăng nhập được. Thử lại.'])
    expect(button('Đăng nhập')).toBeEnabled()

    on(SIGN_IN, () => session('minhan'))
    on('GET /api/v1/me', () => json(AN))
    await fill(account)
    await press('Đăng nhập')
    await screen.findByText('Xin chào, Minh An')
    await act(async () => { await signOut() })
    await screen.findByLabelText('Email')
    expect(screen.queryByText('Không đăng nhập được. Thử lại.')).toBeNull()
  })

  it('mất mạng: báo không kết nối được máy chủ', async () => {
    await open()
    offline()
    await fill(account)
    await press('Đăng nhập')
    await screen.findByText('Không kết nối được máy chủ')
    expect(button('Đăng nhập')).toBeEnabled()
  })

  it('thiếu email hoặc mật khẩu: nhắc nhập, không gửi', async () => {
    await open()
    await fill({ Email: '   ', 'Mật khẩu': 'mat-khau' })
    await press('Đăng nhập')
    await screen.findByText('Vui lòng nhập email và mật khẩu.')
    expect(requests).toEqual([])
  })

  it('nút khóa khi đang gửi, phím Xong trên bàn phím cũng không gửi thêm', async () => {
    const slow = hold(SIGN_IN)
    await open()
    await fill(account)
    await press('Đăng nhập')
    expect(button('Đăng nhập')).toBeDisabled()
    expect(button('Đăng nhập')).toBeBusy()
    await fireEvent(screen.getByLabelText('Mật khẩu'), 'submitEditing')
    await act(() => slow(session('minhan')))
    await screen.findByText('Xin chào, Minh An')
    expect(count(SIGN_IN)).toBe(1)
  })

  it('bàn phím: đúng loại, gợi ý tự điền, Tiếp sang ô sau, Xong thì gửi', async () => {
    await open()
    const [email, password] = [screen.getByLabelText('Email'), screen.getByLabelText('Mật khẩu')]
    expect(email).toHaveProp('keyboardType', 'email-address')
    expect(email).toHaveProp('autoCapitalize', 'none')
    expect(email).toHaveProp('autoComplete', 'email')
    expect(email).toHaveProp('returnKeyType', 'next')
    expect(password).toHaveProp('secureTextEntry', true)
    expect(password).toHaveProp('autoComplete', 'current-password')
    expect(password).toHaveProp('returnKeyType', 'done')

    await fill(account)
    await fireEvent(password, 'submitEditing')
    await screen.findByText('Xin chào, Minh An')
  })
})

describe('đăng ký', () => {
  const account = { 'Tên hiển thị': 'Minh An', Email: AN.email, 'Mật khẩu': 'mat-khau' }

  it('mở từ đăng nhập, gửi tên, vào app', async () => {
    await open()
    await link('Đăng ký')
    await screen.findByText('Tạo tài khoản để lưu tủ truyện và đồng bộ chỗ đang đọc.')
    await fill({ 'Tên hiển thị': ' Minh An ', Email: AN.email, 'Mật khẩu': 'mat-khau' })
    await press('Đăng ký')
    await screen.findByText('Xin chào, Minh An')
    expect(bodies(SIGN_UP)).toEqual([{ name: 'Minh An', email: AN.email, password: 'mat-khau' }])
  })

  it.each([
    ['email đã dùng', refused(422, 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'), 'Email này đã có tài khoản. Hãy đăng nhập hoặc dùng "Quên mật khẩu".'],
    ['mật khẩu ngắn', refused(400, 'PASSWORD_TOO_SHORT'), 'Mật khẩu cần ít nhất 8 ký tự.'],
    ['email sai dạng', refused(400, 'VALIDATION_ERROR', '[body.email] Invalid email address'), 'Email không hợp lệ.'],
  ])('%s', async (_, answer, text) => {
    on(SIGN_UP, answer)
    await open('/dang-ky')
    await fill(account)
    await press('Đăng ký')
    await screen.findByText(text)
  })

  it('máy chủ nhận nhưng không kèm phiên: biểu mẫu báo lỗi', async () => {
    on(SIGN_UP, () => json({ ok: true }))
    await open()
    await link('Đăng ký')
    await fill(account)
    await press('Đăng ký')
    await screen.findByText('Không đăng nhập được. Thử lại.')
  })

  it('thiếu tên thì nhắc tên; ô mật khẩu gợi ý mật khẩu mới', async () => {
    await open('/dang-ky')
    expect(screen.getByLabelText('Mật khẩu')).toHaveProp('autoComplete', 'new-password')
    expect(screen.getByLabelText('Tên hiển thị')).toHaveProp('maxLength', 50)
    await press('Đăng ký')
    await screen.findByText('Vui lòng nhập tên hiển thị.')
    expect(requests).toEqual([])
  })

  it('về đăng nhập không chồng thêm màn', async () => {
    await open()
    await link('Đăng ký')
    await screen.findByLabelText('Tên hiển thị')
    await link('Đăng nhập')
    await waitFor(() => expect(screen).toHavePathname('/dang-nhap'))
    expect(screen.queryByLabelText('Tên hiển thị')).toBeNull()
  })
})

it('phím Tiếp chuyển sang ô sau', async () => {
  const focus = jest.spyOn(TextInput.prototype, 'focus')
  await open('/dang-ky')
  await fireEvent(screen.getByLabelText('Tên hiển thị'), 'submitEditing')
  await fireEvent(screen.getByLabelText('Email'), 'submitEditing')
  expect(focus.mock.contexts).toHaveLength(2)
  focus.mockRestore()
})

it.each(['/dang-nhap', '/dang-ky'])('%s: Điều khoản và Chính sách bảo mật mở trang web; chưa có nút Google', async (url) => {
  const browser = jest.spyOn(WebBrowser, 'openBrowserAsync').mockResolvedValue({ type: WebBrowser.WebBrowserResultType.OPENED })
  await open(url)
  expect(screen.getByText('Tiếp tục nghĩa là bạn đồng ý')).toBeOnTheScreen()
  await link('Điều khoản')
  await link('Chính sách bảo mật')
  expect(browser.mock.calls.map(([to]) => to)).toEqual(['http://localhost:3000/thong-tin/dieu-khoan', 'http://localhost:3000/thong-tin/bao-mat'])
  expect(screen.queryByText(/Google|hoặc/)).toBeNull()
})

describe('quên mật khẩu', () => {
  const send = async (email: string) => {
    await open()
    await link('Quên mật khẩu?')
    await screen.findByText('Nhập email, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.')
    await fill({ Email: email })
    await press('Gửi liên kết')
  }

  it('gửi yêu cầu với trang đặt lại của web, báo như web, quay lại đăng nhập', async () => {
    on(RESET, () => json({ status: true }))
    await send(AN.email)
    const text = `Nếu ${AN.email} đã đăng ký, chúng tôi đã gửi liên kết đặt lại mật khẩu.`
    await screen.findByText(text)
    expect(said()).toEqual([text])
    expect(bodies(RESET)).toEqual([{ email: AN.email, redirectTo: '/dat-lai-mat-khau' }])
    await link('Quay lại đăng nhập')
    await waitFor(() => expect(screen).toHavePathname('/dang-nhap'))
  })

  it.each([
    ['quá nhanh', () => on(RESET, refused(429, '')), 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.'],
    ['mất mạng', offline, 'Không kết nối được máy chủ'],
  ])('%s: báo lỗi, không báo đã gửi', async (_, fail, text) => {
    fail()
    await send(AN.email)
    await screen.findByText(text)
    expect(screen.queryByText(/đã đăng ký/)).toBeNull()
  })

  it('để trống thì không gửi', async () => {
    await send('  ')
    await screen.findByText('Vui lòng nhập email.')
    expect(requests).toEqual([])
  })
})
