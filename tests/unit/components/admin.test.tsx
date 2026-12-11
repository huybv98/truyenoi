import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { DuplicatesTable } from '@/components/admin/DuplicatesTable'
import { UsersTable } from '@/components/admin/UsersTable'
import { StorageUsage } from '@/components/admin/StorageUsage'
import type { AdminUser, DuplicateCandidate, StorageUsage as Usage, StorySummary } from '@/lib/api/types'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const apiFetch = vi.fn()
vi.mock('@/lib/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))
beforeEach(() => { refresh.mockClear(); apiFetch.mockReset(); apiFetch.mockResolvedValue(undefined) })

const sum = (id: string, title: string) => ({ id, slug: id, title }) as unknown as StorySummary
const dup: DuplicateCandidate = { story: sum('s2', 'Bản hai'), uploader: 'reup', duplicateOf: sum('s1', 'Bản một') }
const usage = (blocked: Usage['blocked']): Usage => ({ r2: { imageBytes: 1, audioBytes: 1, limitBytes: 10 }, db: { usedBytes: 1, limitBytes: 10 }, workerRequestsToday: { used: 1, limit: 10 }, blocked })

it('báo đang chặn loại upload', () => {
  render(<StorageUsage usage={usage(['audio'])} />)
  expect(screen.getByRole('status')).toHaveTextContent('Đang chặn upload: audio')
})
it('không có dòng chặn khi không chặn gì', () => {
  render(<StorageUsage usage={usage([])} />)
  expect(screen.queryByRole('status')).toBeNull()
})
it('gộp: gọi route merge với intoId rồi làm mới danh sách', async () => {
  render(<DuplicatesTable items={[dup]} />)
  fireEvent.click(screen.getByRole('button', { name: 'Gộp' }))
  fireEvent.click(within_dialog('Gộp'))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  const [path, , init] = apiFetch.mock.calls[0]
  expect(path).toBe('/api/v1/admin/stories/s2/merge'); expect(init).toMatchObject({ method: 'POST', body: JSON.stringify({ intoId: 's1' }) })
})
it('xóa: gọi DELETE rồi làm mới danh sách', async () => {
  render(<DuplicatesTable items={[dup]} />)
  fireEvent.click(screen.getByRole('button', { name: 'Xóa' }))
  fireEvent.click(within_dialog('Xóa'))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/admin/stories/s2'); expect(apiFetch.mock.calls[0][2]).toMatchObject({ method: 'DELETE' })
})
it('lỗi thì hiện thông báo và không làm mới', async () => {
  apiFetch.mockRejectedValue(new Error('Không tìm thấy truyện'))
  render(<DuplicatesTable items={[dup]} />)
  fireEvent.click(screen.getByRole('button', { name: 'Xóa' })); fireEvent.click(within_dialog('Xóa'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy truyện'); expect(refresh).not.toHaveBeenCalled()
})

// The confirm button shares its label with the row button; the dialog one is the last match.
function within_dialog(name: string) { const all = screen.getAllByRole('button', { name }); return all[all.length - 1] }

it('bảng người dùng không có nút đổi vai trò ở dòng của chính mình', () => {
  const u = (id: string, name: string): AdminUser => ({ id, name, email: `${id}@x`, role: 'author', imageQuotaBytes: null, audioQuotaBytes: null })
  render(<UsersTable viewerId="u1" initial={[u('u1', 'Tôi'), u('u2', 'Người khác')]} page={1} total={2} pageSize={10} hasMore={false} />)
  const rows = screen.getAllByTestId('admin-user')
  expect(rows[0].textContent).not.toContain('Thu quyền tác giả')
  expect(rows[1].textContent).toContain('Thu quyền tác giả')
})
