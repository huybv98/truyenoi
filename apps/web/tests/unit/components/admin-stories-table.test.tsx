import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { AdminStoriesTable } from '@/components/admin/AdminStoriesTable'
import type { AdminStory } from '@truyenoi/api/types'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const apiFetch = vi.fn()
vi.mock('@truyenoi/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))
beforeEach(() => { refresh.mockClear(); apiFetch.mockReset(); apiFetch.mockResolvedValue(undefined) })

const story = (o: Partial<AdminStory> = {}) => ({
  id: 's1', slug: 'kiem-tam', title: 'Kiếm Tâm', coverUrl: '/c.svg', author: { id: 'a', name: 'Thanh Phong' }, chapterCount: 5, adult: false, editorPick: false,
  moderation: 'approved', moderationNote: null, ...o,
}) as AdminStory

it('trạng thái: bị gỡ có nút Khôi phục, gọi API rồi làm mới', async () => {
  render(<AdminStoriesTable rows={[{ story: story({ moderation: 'rejected', moderationNote: 'x' }), takenDown: true }, { story: story({ id: 's2', title: 'Khác', moderation: 'rejected' }), takenDown: false }]} />)
  const [gone, rejected] = screen.getAllByTestId('admin-story')
  expect(gone).toHaveTextContent('Bị gỡ (bản quyền)')
  expect(rejected).toHaveTextContent('Bị từ chối')
  expect(within(rejected).queryByRole('button', { name: /Khôi phục/ })).toBeNull()
  fireEvent.click(within(gone).getByRole('button', { name: 'Khôi phục Kiếm Tâm' }))
  await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/api/v1/admin/stories/s1/restore', expect.anything(), { method: 'POST' }))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
})
it('truyện bị gỡ từ hàng đợi báo cáo ghi đúng lý do, vẫn khôi phục được', () => {
  render(<AdminStoriesTable rows={[{ story: story({ moderation: 'rejected', moderationNote: 'x' }), takenDown: true, byReport: true }]} />)
  const row = screen.getByTestId('admin-story')
  expect(row).toHaveTextContent('Bị gỡ (vi phạm nội dung)')
  expect(within(row).getByRole('button', { name: 'Khôi phục Kiếm Tâm' })).toBeInTheDocument()
})
it('xóa chỉ bật khi gõ đúng tên truyện', async () => {
  render(<AdminStoriesTable rows={[{ story: story(), takenDown: false }]} />)
  fireEvent.click(screen.getByRole('button', { name: 'Xóa Kiếm Tâm' }))
  const dialog = screen.getByRole('dialog')
  const confirm = within(dialog).getByRole('button', { name: 'Xóa truyện' })
  expect(confirm).toBeDisabled()
  fireEvent.change(within(dialog).getByLabelText('Gõ đúng tên truyện để xác nhận'), { target: { value: 'kiếm tâm' } })
  expect(confirm).toBeDisabled()
  fireEvent.change(within(dialog).getByLabelText('Gõ đúng tên truyện để xác nhận'), { target: { value: ' Kiếm Tâm ' } })
  fireEvent.click(confirm)
  await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/api/v1/admin/stories/s1', expect.anything(), { method: 'DELETE' }))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
})
it('BTV đề cử gửi PATCH', async () => {
  apiFetch.mockResolvedValue(story({ editorPick: true }))
  render(<AdminStoriesTable rows={[{ story: story(), takenDown: false }]} />)
  fireEvent.click(screen.getByRole('checkbox', { name: 'BTV đề cử: Kiếm Tâm' }))
  await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/api/v1/admin/stories/s1', expect.anything(), { method: 'PATCH', body: JSON.stringify({ editorPick: true }) }))
  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'BTV đề cử: Kiếm Tâm' })).toBeChecked())
})
it('sửa và chương dẫn tới khu tác giả', () => {
  render(<AdminStoriesTable rows={[{ story: story(), takenDown: false }]} />)
  expect(screen.getByRole('link', { name: 'Sửa Kiếm Tâm' })).toHaveAttribute('href', '/tac-gia/truyen/s1/sua')
  expect(screen.getByRole('link', { name: 'Chương của Kiếm Tâm' })).toHaveAttribute('href', '/tac-gia/truyen/s1')
})
