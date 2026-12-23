import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AuthorApplicationForm } from '@/components/me/AuthorApplicationForm'
import { ApiClientError } from '@truyenoi/api/client'
import type { AuthorApplication } from '@truyenoi/api/types'

const apiFetch = vi.fn()
vi.mock('@truyenoi/api/client', async (orig) => ({ ...(await orig<typeof import('@truyenoi/api/client')>()), apiFetch: (...a: unknown[]) => apiFetch(...a) }))
beforeEach(() => { apiFetch.mockReset() })

const NOW = '2026-12-13T10:00:00.000Z'
const app = (o: Partial<AuthorApplication> = {}): AuthorApplication => ({
  id: 'a9', penName: 'Bút Mới', intro: 'Tôi viết truyện ngắn.', sampleUrl: null, status: 'pending', note: null, createdAt: '2026-12-12T03:00:00.000Z', decidedAt: null, ...o,
})
const fill = (pen: string, intro: string, url = '') => {
  fireEvent.change(screen.getByLabelText('Bút danh'), { target: { value: pen } })
  fireEvent.change(screen.getByLabelText('Giới thiệu ngắn'), { target: { value: intro } })
  fireEvent.change(screen.getByLabelText('Link tác phẩm mẫu (không bắt buộc)'), { target: { value: url } })
}

it('lỗi theo trường hiện ngay, không gửi', () => {
  render(<AuthorApplicationForm initial={null} now={NOW} />)
  fill('a', 'ngắn', 'ftp://x')
  fireEvent.click(screen.getByRole('button', { name: 'Gửi đơn' }))
  expect(screen.getByText('Bút danh dài 2–50 ký tự')).toBeInTheDocument()
  expect(screen.getByText('Giới thiệu dài 10–1000 ký tự')).toBeInTheDocument()
  expect(screen.getByText('Nhập link http:// hoặc https://')).toBeInTheDocument()
  expect(screen.getByLabelText('Bút danh')).toHaveAttribute('aria-invalid', 'true')
  expect(apiFetch).not.toHaveBeenCalled()
})
it('gửi thành công thì thấy Đang chờ duyệt', async () => {
  apiFetch.mockResolvedValue(app())
  render(<AuthorApplicationForm initial={null} now={NOW} />)
  fill(' Bút Mới ', 'Tôi viết truyện ngắn.', 'https://example.com')
  fireEvent.click(screen.getByRole('button', { name: 'Gửi đơn' }))
  expect(await screen.findByRole('heading', { name: 'Đang chờ duyệt' })).toBeInTheDocument()
  const [path, , init] = apiFetch.mock.calls[0]
  expect(path).toBe('/api/v1/me/author-application')
  expect(JSON.parse(init.body)).toEqual({ penName: ' Bút Mới ', intro: 'Tôi viết truyện ngắn.', sampleUrl: 'https://example.com' })
  expect(screen.queryByRole('button', { name: 'Gửi đơn' })).toBeNull()
})
it('lỗi từ máy chủ: theo trường hoặc chung', async () => {
  apiFetch.mockRejectedValueOnce(new ApiClientError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { penName: 'Bút danh đã có' }))
  render(<AuthorApplicationForm initial={null} now={NOW} />)
  fill('Bút Mới', 'Tôi viết truyện ngắn.')
  fireEvent.click(screen.getByRole('button', { name: 'Gửi đơn' }))
  expect(await screen.findByText('Bút danh đã có')).toBeInTheDocument()
  apiFetch.mockRejectedValueOnce(new ApiClientError(409, 'CONFLICT', 'Bạn đã có một đơn đang chờ duyệt'))
  fireEvent.click(screen.getByRole('button', { name: 'Gửi đơn' }))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Bạn đã có một đơn đang chờ duyệt'))
})
it('đơn đang chờ: chỉ hiện trạng thái', () => {
  render(<AuthorApplicationForm initial={app()} now={NOW} />)
  expect(screen.getByRole('heading', { name: 'Đang chờ duyệt' })).toBeInTheDocument()
  expect(screen.getByText(/Bút Mới/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Gửi đơn' })).toBeNull()
})
it('bị từ chối trong 7 ngày: thấy lý do và ngày gửi lại, không có form; quá 7 ngày thì có form', () => {
  const rejected = app({ status: 'rejected', note: 'Chưa có tác phẩm mẫu', decidedAt: '2026-12-10T10:00:00.000Z' })
  const { unmount } = render(<AuthorApplicationForm initial={rejected} now={NOW} />)
  expect(screen.getByText('Đơn trước bị từ chối: Chưa có tác phẩm mẫu')).toBeInTheDocument()
  expect(screen.getByText('Bạn có thể gửi lại từ 17:00 17/12/2026.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Gửi đơn' })).toBeNull()
  unmount()
  render(<AuthorApplicationForm initial={rejected} now="2026-12-17T10:00:00.000Z" />)
  expect(screen.getByText('Đơn trước bị từ chối: Chưa có tác phẩm mẫu')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Gửi đơn' })).toBeInTheDocument()
})
