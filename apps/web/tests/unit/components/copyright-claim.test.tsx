import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { CopyrightClaimDialog } from '@/components/story-page/CopyrightClaimDialog'
import { ApiClientError } from '@truyenoi/api/client'

const apiFetch = vi.fn()
const nav = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => nav, usePathname: () => '/truyen/kiem-tam' }))
vi.mock('@truyenoi/api/client', async (orig) => ({ ...(await orig<typeof import('@truyenoi/api/client')>()), apiFetch: (...a: unknown[]) => apiFetch(...a) }))
// Radix sizes the hidden form input of a checkbox inside a form; jsdom has no ResizeObserver.
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
beforeEach(() => { nav.push.mockClear(); apiFetch.mockReset(); apiFetch.mockResolvedValue({ id: 'k9', status: 'open', createdAt: '2026-12-13T00:00:00Z' }) })

const open = () => {
  render(<CopyrightClaimDialog slug="kiem-tam" signedIn />)
  fireEvent.click(screen.getByRole('button', { name: 'Báo vi phạm bản quyền' }))
  return screen.getByRole('dialog')
}
const fill = (d: HTMLElement) => {
  fireEvent.change(within(d).getByLabelText('Họ tên'), { target: { value: 'Trần Văn Bản' } })
  fireEvent.change(within(d).getByLabelText('Email liên hệ'), { target: { value: 'ban@example.com' } })
  fireEvent.change(within(d).getByLabelText('Mô tả vi phạm'), { target: { value: 'Tôi là tác giả gốc của truyện này.' } })
}

it('lỗi theo trường như khi máy chủ kiểm, không gọi API', () => {
  const d = open()
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi khiếu nại' }))
  for (const m of ['Họ tên dài 2–100 ký tự', 'Nhập email liên hệ hợp lệ', 'Mô tả dài 10–2000 ký tự', 'Cần xác nhận bạn là chủ sở hữu hoặc được ủy quyền']) {
    expect(within(d).getByText(m)).toBeInTheDocument()
  }
  expect(within(d).getByLabelText('Họ tên')).toHaveAttribute('aria-invalid', 'true')
  expect(apiFetch).not.toHaveBeenCalled()
})
it('gửi được thì hiện lời cảm ơn thay cho form', async () => {
  const d = open()
  fill(d)
  fireEvent.change(within(d).getByLabelText('Link bằng chứng (không bắt buộc)'), { target: { value: 'https://example.com/goc' } })
  fireEvent.click(within(d).getByRole('checkbox', { name: 'Tôi là chủ sở hữu hoặc được ủy quyền' }))
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi khiếu nại' }))
  expect(await within(d).findByRole('status')).toHaveTextContent('Đã gửi khiếu nại. Quản trị viên sẽ liên hệ qua email nếu cần thêm thông tin.')
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/stories/kiem-tam/copyright-claims')
  expect(JSON.parse(apiFetch.mock.calls[0][2].body)).toEqual({
    name: 'Trần Văn Bản', email: 'ban@example.com', description: 'Tôi là tác giả gốc của truyện này.', evidenceUrl: 'https://example.com/goc', confirm: true,
  })
  expect(within(d).queryByRole('button', { name: 'Gửi khiếu nại' })).toBeNull()
})
it('lỗi trường từ máy chủ hiện ở ô đó, lỗi khác hiện chung', async () => {
  apiFetch.mockRejectedValueOnce(new ApiClientError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { email: 'Email này không dùng được' }))
  apiFetch.mockRejectedValueOnce(new ApiClientError(429, 'RATE_LIMITED', 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút'))
  const d = open()
  fill(d)
  fireEvent.click(within(d).getByRole('checkbox', { name: 'Tôi là chủ sở hữu hoặc được ủy quyền' }))
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi khiếu nại' }))
  expect(await within(d).findByText('Email này không dùng được')).toBeInTheDocument()
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi khiếu nại' }))
  await waitFor(() => expect(within(d).getByRole('alert')).toHaveTextContent('Bạn thao tác quá nhanh'))
})
it('khách bấm báo vi phạm thì sang trang đăng nhập, không mở form', () => {
  render(<CopyrightClaimDialog slug="kiem-tam" signedIn={false} />)
  fireEvent.click(screen.getByRole('button', { name: 'Báo vi phạm bản quyền' }))
  expect(nav.push).toHaveBeenCalledWith('/dang-nhap?next=%2Ftruyen%2Fkiem-tam')
  expect(screen.queryByRole('dialog')).toBeNull()
})
it('phiên hết hạn giữa chừng (401) thì sang trang đăng nhập', async () => {
  apiFetch.mockRejectedValueOnce(new ApiClientError(401, 'UNAUTHENTICATED', 'Cần đăng nhập'))
  const d = open()
  fill(d)
  fireEvent.click(within(d).getByRole('checkbox', { name: 'Tôi là chủ sở hữu hoặc được ủy quyền' }))
  fireEvent.click(within(d).getByRole('button', { name: 'Gửi khiếu nại' }))
  await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dang-nhap?next=%2Ftruyen%2Fkiem-tam'))
})
