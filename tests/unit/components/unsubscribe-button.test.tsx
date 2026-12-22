import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UnsubscribeButton } from '@/components/info/UnsubscribeButton'

afterEach(() => { vi.unstubAllGlobals() })

it('mở trang không gọi API; bấm mới hủy, rồi báo đã hủy', async () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchMock)
  render(<UnsubscribeButton userId="u 1" token="a-b_c" />)
  expect(fetchMock).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Hủy nhận email' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Đã hủy. Bạn có thể bật lại ở màn Tôi.')
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/v1/email/unsubscribe?u=u+1&t=a-b_c', expect.objectContaining({ method: 'POST' }))
})
it('lỗi mạng: báo lỗi, nút vẫn bấm lại được', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('x')))
  render(<UnsubscribeButton userId="u1" token="t" />)
  await userEvent.click(screen.getByRole('button', { name: 'Hủy nhận email' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được máy chủ')
  expect(screen.getByRole('button', { name: 'Hủy nhận email' })).toBeEnabled()
})
