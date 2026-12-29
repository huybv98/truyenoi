import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { ActionQueue, type ActionRow } from '@/components/admin/ActionQueue'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const apiFetch = vi.fn()
vi.mock('@truyenoi/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))
beforeEach(() => { refresh.mockClear(); apiFetch.mockReset(); apiFetch.mockResolvedValue(undefined) })

const rows: ActionRow[] = [
  { id: 'comment/c 1', path: 'comment/c%201', name: 'bình luận của An', cells: ['Bình luận', 'Spam spam'] },
  { id: 'review/r2', path: 'review/r2', name: 'đánh giá của Bình', cells: ['Đánh giá', 'Dở'] },
]
const reports = (r = rows) => (
  <ActionQueue
    title="Báo cáo" empty="Không có báo cáo nào cần xử lý." base="/api/v1/admin/reports" testId="report-row" columns={['Loại', 'Nội dung']} rows={r}
    quick={{ action: 'dismiss', label: 'Bỏ qua' }} confirm={{ action: 'hide', label: 'Ẩn', description: 'Xóa hẳn.', mute: true }}
  />
)

it('rỗng thì hiện câu báo, không có bảng', () => {
  render(reports([]))
  expect(screen.getByText('Không có báo cáo nào cần xử lý.')).toBeInTheDocument()
  expect(screen.queryByRole('table')).toBeNull()
})
it('bỏ qua chạy ngay: POST dismiss, dòng biến mất, làm mới trang', async () => {
  render(reports())
  fireEvent.click(within(screen.getAllByTestId('report-row')[0]).getByRole('button', { name: 'Bỏ qua' }))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/admin/reports/comment/c%201/dismiss')
  expect(apiFetch.mock.calls[0][2]).toEqual({ method: 'POST' })
  expect(screen.getAllByTestId('report-row')).toHaveLength(1)
})
it('ẩn hỏi lại; mặc định không khóa, chọn ô thì gửi mute: true', async () => {
  render(reports())
  fireEvent.click(within(screen.getAllByTestId('report-row')[1]).getByRole('button', { name: 'Ẩn' }))
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveTextContent('Ẩn “đánh giá của Bình”?')
  expect(apiFetch).not.toHaveBeenCalled()
  const box = within(dialog).getByRole('checkbox', { name: 'Khóa bình luận của người viết 7 ngày' })
  expect(box).not.toBeChecked()
  fireEvent.click(box)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ẩn' }))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/admin/reports/review/r2/hide')
  expect(apiFetch.mock.calls[0][2]).toEqual({ method: 'POST', body: JSON.stringify({ mute: true }) })
  expect(screen.queryByRole('dialog')).toBeNull()

  fireEvent.click(within(screen.getAllByTestId('report-row')[0]).getByRole('button', { name: 'Ẩn' }))
  expect(within(screen.getByRole('dialog')).getByRole('checkbox')).not.toBeChecked()
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ẩn' }))
  await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(2))
  expect(apiFetch.mock.calls[1][2]).toEqual({ method: 'POST', body: JSON.stringify({ mute: false }) })
})
it('hộp không có ô khóa thì POST không body; lỗi máy chủ hiện trong hộp, dòng còn', async () => {
  apiFetch.mockRejectedValue(new Error('Khiếu nại này đã được xử lý'))
  render(
    <ActionQueue
      title="Khiếu nại bản quyền" empty="x" base="/api/v1/admin/copyright-claims" testId="claim-row" columns={['Truyện']}
      rows={[{ id: 'k1', path: 'k1', name: 'Mùa Hạ', cells: ['Mùa Hạ'] }]}
      quick={{ action: 'dismiss', label: 'Bác bỏ' }} confirm={{ action: 'remove', label: 'Gỡ truyện', description: 'Truyện biến mất.' }}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Gỡ truyện' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByRole('checkbox')).toBeNull()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Gỡ truyện' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Khiếu nại này đã được xử lý')
  expect(apiFetch.mock.calls[0]).toEqual(['/api/v1/admin/copyright-claims/k1/remove', expect.anything(), { method: 'POST' }])
  expect(screen.getAllByTestId('claim-row')).toHaveLength(1)
})
it('dòng có việc riêng: nhãn, lời hỏi và ô khóa theo dòng, không theo bảng', async () => {
  render(reports([
    { id: 'story/s1', path: 'story/s1', name: 'Mùa Hạ', cells: ['Truyện', 'Mùa Hạ'], confirm: { action: 'hide', label: 'Gỡ truyện', description: 'Truyện biến mất.' } },
    ...rows,
  ]))
  const [story, comment] = screen.getAllByTestId('report-row')
  expect(within(comment).getByRole('button', { name: 'Ẩn' })).toBeInTheDocument()
  expect(within(story).queryByRole('button', { name: 'Ẩn' })).toBeNull()
  fireEvent.click(within(story).getByRole('button', { name: 'Gỡ truyện' }))
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveTextContent('Gỡ truyện “Mùa Hạ”?')
  expect(dialog).toHaveTextContent('Truyện biến mất.')
  expect(within(dialog).queryByRole('checkbox')).toBeNull()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Gỡ truyện' }))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/admin/reports/story/s1/hide')
  // The table's own action sends JSON to this endpoint, so it refuses a POST without a body. This row has no choice to send.
  expect(apiFetch.mock.calls[0][2]).toEqual({ method: 'POST', body: '{}' })
})
it('dòng báo lỗi chương: nút "Đã sửa" chạy dismiss, không có nút Ẩn', async () => {
  render(reports([{ id: 'chapter/k:3', path: 'chapter/k%3A3', name: 'Chương 3: A', cells: ['Chương', 'Chương 3: A'], quickLabel: 'Đã sửa', noConfirm: true }]))
  const row = screen.getByTestId('report-row')
  expect(within(row).queryByRole('button', { name: 'Ẩn' })).toBeNull()
  fireEvent.click(within(row).getByRole('button', { name: 'Đã sửa' }))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/admin/reports/chapter/k%3A3/dismiss')
})
it('dòng khóa được tài khoản: hỏi bằng lời riêng, PUT tới địa chỉ riêng, dòng biến mất; việc thứ nhất vẫn như cũ', async () => {
  const person: ActionRow = {
    id: 'user/u2', path: 'user/u2', name: 'Bình', cells: ['Người dùng', 'Bình'], confirm: { action: 'hide', label: 'Khóa bình luận', description: 'Bảy ngày.' },
    ban: { url: '/api/v1/admin/users/u2/ban', label: 'Khóa tài khoản', description: 'Ra khỏi mọi máy.' },
  }
  render(reports([person, ...rows]))
  expect(screen.getAllByRole('button', { name: 'Khóa tài khoản' })).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Khóa bình luận' }))
  expect(screen.getByRole('dialog')).toHaveTextContent('Bảy ngày.')
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }))

  fireEvent.click(screen.getByRole('button', { name: 'Khóa tài khoản' }))
  const dialog = screen.getByRole('dialog', { name: 'Khóa tài khoản “Bình”?' })
  expect(dialog).toHaveTextContent('Ra khỏi mọi máy.')
  expect(within(dialog).queryByRole('checkbox')).toBeNull()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Khóa tài khoản' }))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  expect(apiFetch.mock.calls).toEqual([['/api/v1/admin/users/u2/ban', expect.anything(), { method: 'PUT' }]])
  expect(screen.getAllByTestId('report-row')).toHaveLength(2)
})
