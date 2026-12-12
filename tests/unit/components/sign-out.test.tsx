import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SignOutButton } from '@/components/me/SignOutButton'
import { SessionRefresh } from '@/components/shell/SessionRefresh'

const h = vi.hoisted(() => ({ signOut: vi.fn(), getSession: vi.fn(), goTo: vi.fn(), mockSignOut: vi.fn() }))
vi.mock('@/app/(site)/auth-actions', () => ({ signOut: h.mockSignOut }))
vi.mock('@/lib/auth-client', () => ({ authClient: { signOut: h.signOut, getSession: h.getSession }, goTo: h.goTo }))
beforeEach(() => { h.signOut.mockReset(); h.getSession.mockReset(); h.goTo.mockReset() })

it('SignOutButton backend: gọi Better Auth signOut rồi về màn đăng nhập', async () => {
  h.signOut.mockResolvedValue({ data: { success: true }, error: null })
  render(<SignOutButton backend />)
  fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }))
  await waitFor(() => expect(h.goTo).toHaveBeenCalledWith('/dang-nhap'))
  expect(h.signOut).toHaveBeenCalledTimes(1)
})
it('SignOutButton backend: đăng xuất lỗi thì ở lại trang, không chuyển về trang chủ', async () => {
  h.signOut.mockResolvedValue({ data: null, error: { status: 500 } })
  render(<SignOutButton backend />)
  fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }))
  await waitFor(() => expect(h.signOut).toHaveBeenCalled())
  await waitFor(() => expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeEnabled())
  expect(h.goTo).not.toHaveBeenCalled()
})
it('SignOutButton chế độ giả: vẫn là form gửi server action, không gọi Better Auth', () => {
  render(<SignOutButton backend={false} />)
  const btn = screen.getByRole('button', { name: 'Đăng xuất' })
  expect(btn).toHaveAttribute('type', 'submit')
  expect(btn.closest('form')).not.toBeNull()
  expect(h.signOut).not.toHaveBeenCalled()
})
it('SessionRefresh: gọi getSession đúng một lần khi mount, không render gì', async () => {
  h.getSession.mockResolvedValue({ data: null, error: null })
  const { container, rerender } = render(<SessionRefresh />)
  rerender(<SessionRefresh />)
  await waitFor(() => expect(h.getSession).toHaveBeenCalledTimes(1))
  expect(container).toBeEmptyDOMElement()
})
