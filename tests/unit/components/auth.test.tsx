import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AuthForm } from '@/components/auth/AuthForm'
import { ForgotForm } from '@/components/auth/ForgotForm'

const h = vi.hoisted(() => ({ email: vi.fn(), social: vi.fn(), signUp: vi.fn(), goTo: vi.fn() }))
vi.mock('@/app/(site)/auth-actions', () => ({ signIn: vi.fn() }))
vi.mock('@/lib/auth-client', () => ({ authClient: { signIn: { email: h.email, social: h.social }, signUp: { email: h.signUp } }, goTo: h.goTo }))
beforeEach(() => { h.email.mockReset(); h.social.mockReset(); h.signUp.mockReset(); h.goTo.mockReset() })

it('ForgotForm: vùng status có sẵn và rỗng, rồi mới được điền', () => {
  render(<ForgotForm />)
  const status = screen.getByRole('status')
  expect(status).toBeEmptyDOMElement()
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.c' } })
  fireEvent.submit(status.closest('form')!)
  expect(screen.getByRole('status')).toBe(status)
  expect(status).toHaveTextContent('a@b.c')
})
it('AuthForm: vùng alert có sẵn và rỗng; nút Google bị khóa', () => {
  render(<AuthForm mode="login" next="/" backend={false} google={false} />)
  expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  expect(screen.getByRole('button', { name: /Google/ })).toBeDisabled()
})

describe('AuthForm đăng nhập bằng Better Auth', () => {
  const login = (props: Partial<Parameters<typeof AuthForm>[0]> = {}) => render(<AuthForm mode="login" next="/tu-truyen" backend google={false} {...props} />)
  const submit = () => {
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.c' } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'matkhau-dev' } })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  }
  it('sai mật khẩu hiện câu tiếng Việt và giữ email', async () => {
    h.email.mockResolvedValue({ data: null, error: { status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' } })
    login()
    submit()
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.'))
    expect(h.email).toHaveBeenCalledWith({ email: 'a@b.c', password: 'matkhau-dev' })
    expect(screen.getByLabelText('Email')).toHaveValue('a@b.c')
    expect(h.goTo).not.toHaveBeenCalled()
  })
  it('đúng thì tải lại trang ở next', async () => {
    h.email.mockResolvedValue({ data: {}, error: null })
    login()
    submit()
    await waitFor(() => expect(h.goTo).toHaveBeenCalledWith('/tu-truyen'))
  })
  it('có Google thì nút mở đăng nhập Google, lỗi quay về trang này giữ next', async () => {
    h.social.mockResolvedValue({ data: {}, error: null })
    login({ google: true })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Google/ })) })
    expect(h.social).toHaveBeenCalledWith({ provider: 'google', callbackURL: '/tu-truyen', errorCallbackURL: '/dang-nhap?next=%2Ftu-truyen' })
  })
  it('lỗi từ trang (Google) hiện ở vùng alert', () => {
    login({ notice: 'Đăng nhập Google không thành công, vui lòng thử lại.' })
    expect(screen.getByRole('alert')).toHaveTextContent('Đăng nhập Google không thành công')
  })
})

describe('AuthForm đăng ký bằng Better Auth', () => {
  const fill = (name: string) => {
    render(<AuthForm mode="register" next="/tu-truyen" backend google={false} />)
    fireEvent.change(screen.getByLabelText('Tên hiển thị'), { target: { value: name } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'moi@b.c' } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'matkhau-moi' } })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký' }))
  }
  it('gửi tên, email, mật khẩu; xong thì tải lại trang ở next', async () => {
    h.signUp.mockResolvedValue({ data: {}, error: null })
    fill('Bạn Đọc')
    await waitFor(() => expect(h.goTo).toHaveBeenCalledWith('/tu-truyen'))
    expect(h.signUp).toHaveBeenCalledWith({ name: 'Bạn Đọc', email: 'moi@b.c', password: 'matkhau-moi' })
  })
  it('tên rỗng thì báo, không gọi Better Auth', async () => {
    fill('  ')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập tên hiển thị.'))
    expect(h.signUp).not.toHaveBeenCalled()
  })
  it('email đã có tài khoản thì báo và giữ tên', async () => {
    h.signUp.mockResolvedValue({ data: null, error: { status: 422, code: 'USER_ALREADY_EXISTS' } })
    fill('Bạn Đọc')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Email này đã có tài khoản'))
    expect(screen.getByLabelText('Tên hiển thị')).toHaveValue('Bạn Đọc')
    expect(h.goTo).not.toHaveBeenCalled()
  })
})
