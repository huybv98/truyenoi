import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { GenresManager } from '@/components/admin/GenresManager'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const apiFetch = vi.fn()
vi.mock('@truyenoi/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))
beforeEach(() => { refresh.mockClear(); apiFetch.mockReset(); apiFetch.mockResolvedValue(undefined) })

const GENRES = [{ slug: 'tien-hiep', name: 'Tiên hiệp' }, { slug: 'kiem-hiep', name: 'Kiếm hiệp' }, { slug: 'do-thi', name: 'Đô thị' }]
const body = (i: number) => JSON.parse(apiFetch.mock.calls[i][2].body)

it('lên/xuống gửi cả thứ tự mới; mục đầu không lên được, mục cuối không xuống được', async () => {
  render(<GenresManager initial={GENRES} />)
  expect(screen.getByRole('button', { name: 'Đưa Tiên hiệp lên' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Đưa Đô thị xuống' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Đưa Kiếm hiệp lên' }))
  await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(1))
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/admin/genres')
  expect(apiFetch.mock.calls[0][2].method).toBe('PUT')
  expect(body(0)).toEqual({ slugs: ['kiem-hiep', 'tien-hiep', 'do-thi'] })
  await waitFor(() => expect(screen.getAllByTestId('genre-row').map((r) => r.textContent)).toEqual([expect.stringContaining('Kiếm hiệp'), expect.stringContaining('Tiên hiệp'), expect.stringContaining('Đô thị')]))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
})
it('thứ tự chỉ đổi sau khi server lưu xong, để tải lại trang không mất thứ tự vừa thấy', async () => {
  let done = () => {}
  apiFetch.mockReturnValue(new Promise<void>((r) => { done = r }))
  render(<GenresManager initial={GENRES} />)
  fireEvent.click(screen.getByRole('button', { name: 'Đưa Kiếm hiệp lên' }))
  await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(1))
  expect(screen.getAllByTestId('genre-row')[0]).toHaveTextContent('Tiên hiệp')
  done()
  await waitFor(() => expect(screen.getAllByTestId('genre-row')[0]).toHaveTextContent('Kiếm hiệp'))
})
it('thêm thể loại gửi tên rồi làm mới', async () => {
  render(<GenresManager initial={GENRES} />)
  fireEvent.change(screen.getByLabelText('Tên thể loại mới'), { target: { value: 'Xuyên Không' } })
  fireEvent.click(screen.getByRole('button', { name: 'Thêm' }))
  await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/api/v1/admin/genres', expect.anything(), expect.objectContaining({ method: 'POST' })))
  expect(body(0)).toEqual({ name: 'Xuyên Không' })
  await waitFor(() => expect(refresh).toHaveBeenCalled())
})
it('đổi tên qua hộp thoại', async () => {
  render(<GenresManager initial={GENRES} />)
  fireEvent.click(screen.getByRole('button', { name: 'Đổi tên Đô thị' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('Tên mới'), { target: { value: 'Đô thị hiện đại' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
  await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/api/v1/admin/genres/do-thi', expect.anything(), expect.objectContaining({ method: 'PATCH' })))
  expect(body(0)).toEqual({ name: 'Đô thị hiện đại' })
})
it('xóa hỏi xác nhận và hiện lời 409 của máy chủ', async () => {
  apiFetch.mockRejectedValue(new Error('Thể loại đang có 3 truyện'))
  render(<GenresManager initial={GENRES} />)
  fireEvent.click(screen.getByRole('button', { name: 'Xóa Tiên hiệp' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Thể loại đang có 3 truyện')
  expect(apiFetch).toHaveBeenCalledWith('/api/v1/admin/genres/tien-hiep', expect.anything(), { method: 'DELETE' })
})
