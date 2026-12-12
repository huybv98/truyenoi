import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AuthForm } from '@/components/auth/AuthForm'
import { ForgotForm } from '@/components/auth/ForgotForm'

const h = vi.hoisted(() => ({ email: vi.fn(), social: vi.fn(), goTo: vi.fn() }))
vi.mock('@/app/(site)/auth-actions', () => ({ signIn: vi.fn() }))
vi.mock('@/lib/auth-client', () => ({ authClient: { signIn: { email: h.email, social: h.social } }, goTo: h.goTo }))
beforeEach(() => { h.email.mockReset(); h.social.mockReset(); h.goTo.mockReset() })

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
