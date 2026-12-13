import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AdultGate } from '@/components/story/AdultGate'
import { Cover } from '@/components/story/Cover'

const refresh = vi.fn()
const back = vi.fn()
const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, back, push }) }))
const apiFetch = vi.fn()
vi.mock('@/lib/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))
beforeEach(() => { refresh.mockClear(); back.mockClear(); push.mockClear(); apiFetch.mockReset(); apiFetch.mockResolvedValue({ showAdult: true }) })

it('bìa truyện 18+ có nhãn, truyện thường không', () => {
  const { rerender } = render(<Cover src="/c.svg" adult />)
  expect(screen.getByText('18+')).toBeInTheDocument()
  rerender(<Cover src="/c.svg" />)
  expect(screen.queryByText('18+')).toBeNull()
})

it('màn chắn: tiếp tục bật cài đặt rồi tải lại trang', async () => {
  render(<AdultGate />)
  expect(screen.getByText('Truyện có nội dung dành cho người từ 18 tuổi')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Tôi đã đủ 18 tuổi, tiếp tục' }))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  const [path, , init] = apiFetch.mock.calls[0]
  expect(path).toBe('/api/v1/me/settings')
  expect(init).toMatchObject({ method: 'PUT', body: JSON.stringify({ showAdult: true }) })
})

it('màn chắn: lỗi thì báo, không tải lại', async () => {
  apiFetch.mockRejectedValue(new Error('Không kết nối được máy chủ'))
  render(<AdultGate />)
  fireEvent.click(screen.getByRole('button', { name: 'Tôi đã đủ 18 tuổi, tiếp tục' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được máy chủ')
  expect(refresh).not.toHaveBeenCalled()
})

it('màn chắn: quay lại trang trước, không có lịch sử thì về trang chủ', () => {
  render(<AdultGate />)
  const length = vi.spyOn(window.history, 'length', 'get')
  length.mockReturnValue(3)
  fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }))
  expect(back).toHaveBeenCalled()
  length.mockReturnValue(1)
  fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }))
  expect(push).toHaveBeenCalledWith('/')
  length.mockRestore()
})
