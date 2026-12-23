import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ApiClientError } from '@truyenoi/api/client'
import { DeleteAccount } from '@/components/me/DeleteAccount'

const h = vi.hoisted(() => ({ apiFetch: vi.fn(), signOut: vi.fn(), goTo: vi.fn(), mockSignOut: vi.fn() }))
vi.mock('@truyenoi/api/client', async (original) => ({ ...(await original<object>()), apiFetch: h.apiFetch }))
vi.mock('@/app/(site)/auth-actions', () => ({ signOut: h.mockSignOut }))
vi.mock('@/lib/auth-client', () => ({ authClient: { signOut: h.signOut }, goTo: h.goTo }))

const EMAIL = 'minhan@example.com'
beforeEach(() => {
  h.apiFetch.mockReset().mockResolvedValue(undefined)
  h.signOut.mockReset().mockResolvedValue({ error: null })
  h.goTo.mockReset(); h.mockSignOut.mockReset()
})

const open = (o: Partial<Parameters<typeof DeleteAccount>[0]> = {}) => {
  render(<DeleteAccount email={EMAIL} stories={0} isAdmin={false} backend {...o} />)
  fireEvent.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
}
const field = () => screen.getByLabelText(/Gõ email .* để xác nhận/)
const submit = () => screen.getByRole('button', { name: 'Xóa vĩnh viễn' })
const type = (value: string) => fireEvent.change(field(), { target: { value } })

it('nút khóa tới khi email khớp, không kể hoa thường và khoảng trắng', () => {
  open()
  expect(submit()).toBeDisabled()
  for (const v of ['minhan', 'khac@example.com']) { type(v); expect(submit()).toBeDisabled() }
  for (const v of [EMAIL, `  ${EMAIL.toUpperCase()} `]) { type(v); expect(submit()).toBeEnabled() }
})

it('nói rõ mất gì; tác giả có 3 truyện thấy số truyện, người không có truyện thì không', () => {
  open({ stories: 3 })
  const dialog = screen.getByRole('dialog', { name: 'Xóa tài khoản?' })
  for (const w of ['hồ sơ', 'tiến độ', 'theo dõi', 'bình luận', 'đánh giá', 'không khôi phục được']) expect(dialog.textContent?.toLowerCase()).toContain(w)
  expect(screen.getByText('3 truyện của bạn cùng mọi chương sẽ bị xóa')).toBeInTheDocument()
})
it('không có truyện nào thì không nhắc tới truyện của bạn', () => {
  open()
  expect(screen.queryByText(/truyện của bạn/)).toBeNull()
})

it('xóa xong: đăng xuất như nút Đăng xuất rồi về /dang-nhap, chỉ gửi một lần', async () => {
  open()
  type(`${EMAIL} `)
  fireEvent.click(submit())
  fireEvent.submit(field().closest('form')!)
  await waitFor(() => expect(h.goTo).toHaveBeenCalledWith('/dang-nhap'))
  expect(h.apiFetch).toHaveBeenCalledTimes(1)
  expect(h.apiFetch.mock.calls[0][0]).toBe('/api/v1/me')
  expect(h.apiFetch.mock.calls[0][2]).toEqual({ method: 'DELETE', body: JSON.stringify({ confirmEmail: `${EMAIL} ` }) })
  expect(h.signOut).toHaveBeenCalledTimes(1)
  expect(submit()).toBeDisabled()
})
it('đã xóa mà đăng xuất lỗi thì vẫn về /dang-nhap: phiên đã chết trên máy chủ', async () => {
  h.signOut.mockResolvedValue({ error: { status: 503 } })
  open()
  type(EMAIL)
  fireEvent.click(submit())
  await waitFor(() => expect(h.goTo).toHaveBeenCalledWith('/dang-nhap'))
})
it('chế độ giả: đăng xuất bằng server action, không gọi Better Auth', async () => {
  open({ backend: false })
  type(EMAIL)
  fireEvent.click(submit())
  await waitFor(() => expect(h.mockSignOut).toHaveBeenCalledTimes(1))
  expect(h.signOut).not.toHaveBeenCalled()
})

it('lỗi ở ô email gắn với ô; vẫn đăng nhập và gửi lại được', async () => {
  h.apiFetch.mockRejectedValue(new ApiClientError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { confirmEmail: 'Email không khớp với tài khoản' }))
  open()
  type(EMAIL)
  fireEvent.click(submit())
  await waitFor(() => expect(field()).toHaveAccessibleDescription('Email không khớp với tài khoản'))
  expect(field()).toHaveAttribute('aria-invalid', 'true')
  expect(submit()).toBeEnabled()
  expect(h.signOut).not.toHaveBeenCalled()
  expect(h.goTo).not.toHaveBeenCalled()
})
it('lỗi mạng: báo lỗi, ở lại trang', async () => {
  h.apiFetch.mockRejectedValue(new ApiClientError(0, 'NETWORK', 'Không kết nối được máy chủ'))
  open()
  type(EMAIL)
  fireEvent.click(submit())
  expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được máy chủ')
  expect(h.goTo).not.toHaveBeenCalled()
})
it('đang gửi thì khóa ô, nút Hủy và phím Esc', async () => {
  h.apiFetch.mockReturnValue(new Promise(() => {}))
  open()
  type(EMAIL)
  fireEvent.click(submit())
  await waitFor(() => expect(submit()).toBeDisabled())
  expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled()
  fireEvent.keyDown(field(), { key: 'Escape' })
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

it('quản trị viên: không có nút, chỉ có lời giải thích', () => {
  render(<DeleteAccount email={EMAIL} stories={0} isAdmin backend />)
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.getByText('Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước.')).toBeInTheDocument()
})
