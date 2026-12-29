import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { formatQuota } from '@/components/author/QuotaBars'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdultToggle } from '@/components/admin/AdultToggle'
import { DuplicatesTable } from '@/components/admin/DuplicatesTable'
import { ModerationQueue } from '@/components/admin/ModerationQueue'
import { UsersTable } from '@/components/admin/UsersTable'
import { StorageUsage } from '@/components/admin/StorageUsage'
import type { AdminUser, DuplicateCandidate, StorageUsage as Usage, StorySummary } from '@truyenoi/api/types'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const apiFetch = vi.fn()
vi.mock('@truyenoi/api/client', () => ({ apiFetch: (...a: unknown[]) => apiFetch(...a) }))
beforeEach(() => { refresh.mockClear(); apiFetch.mockReset(); apiFetch.mockResolvedValue(undefined) })

const sum = (id: string, title: string) => ({ id, slug: id, title }) as unknown as StorySummary
const dup: DuplicateCandidate = { story: sum('s2', 'Bản hai'), uploader: 'reup', duplicateOf: sum('s1', 'Bản một') }
const usage = (blocked: Usage['blocked']): Usage => ({ r2: { imageBytes: 1, audioBytes: 1, backupBytes: 0, limitBytes: 10 }, db: { usedBytes: 1, limitBytes: 10 }, workerRequestsToday: { used: 1, limit: 10 }, blocked })

it('báo đang chặn loại upload', () => {
  render(<StorageUsage usage={usage(['audio'])} />)
  expect(screen.getByRole('status')).toHaveTextContent('Đang chặn upload: audio')
})
it('R2 hiện phần sao lưu và cộng nó vào tổng đã dùng', () => {
  const GiB = 1024 ** 3
  render(<StorageUsage usage={{ ...usage([]), r2: { imageBytes: 2 * GiB, audioBytes: GiB, backupBytes: 6 * GiB, limitBytes: 10 * GiB } }} />)
  expect(screen.getByText('Cloudflare R2 (ảnh 2 GB + audio 1 GB + sao lưu 6 GB)')).toBeInTheDocument()
  expect(screen.getByText('9 GB / 10 GB')).toBeInTheDocument()
  expect(screen.getByRole('progressbar', { name: /Cloudflare R2/ })).toHaveAttribute('aria-valuenow', '90')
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
  const u = (id: string, name: string): AdminUser => ({ id, name, email: `${id}@x`, role: 'author', imageQuotaBytes: null, audioQuotaBytes: null, mutedUntil: null, bannedAt: null })
  render(<UsersTable viewerId="u1" initial={[u('u1', 'Tôi'), u('u2', 'Người khác')]} />)
  const rows = screen.getAllByTestId('admin-user')
  expect(rows[0].textContent).not.toContain('Thu quyền tác giả')
  expect(rows[1].textContent).toContain('Thu quyền tác giả')
})

const GB = 1024 ** 3
const user = (o: Partial<AdminUser> = {}): AdminUser => ({ id: 'u2', name: 'Người khác', email: 'u2@x', role: 'reader', imageQuotaBytes: null, audioQuotaBytes: null, mutedUntil: null, bannedAt: null, ...o })
const table = (users: AdminUser[]) => <UsersTable viewerId="u1" initial={users} />

it('nút hạn mức có tên truy cập bắt đầu bằng chữ nhìn thấy', () => {
  render(table([user({ imageQuotaBytes: 2 * GB })]))
  const b = screen.getByRole('button', { name: /Sửa hạn mức/ })
  expect(b.getAttribute('aria-label')!.startsWith(b.textContent!)).toBe(true)
})
it('bảng người dùng theo props mới sau router.refresh', () => {
  const { rerender } = render(table([user()]))
  expect(screen.getByText('Người khác')).toBeInTheDocument()
  rerender(table([user({ name: 'Tên mới' })]))
  expect(screen.getByText('Tên mới')).toBeInTheDocument()
})
it('hạn mức: chỉ gửi trường đã đổi, trường không đụng giữ nguyên byte gốc', async () => {
  const odd = Math.round(1.234567 * GB)
  apiFetch.mockResolvedValue(user({ imageQuotaBytes: odd, audioQuotaBytes: 3 * GB }))
  render(table([user({ imageQuotaBytes: odd })]))
  fireEvent.click(screen.getByRole('button', { name: /Sửa hạn mức/ }))
  expect((screen.getByLabelText('Ảnh (GB)') as HTMLInputElement).value).toBe('1.23')
  fireEvent.change(screen.getByLabelText('Audio (GB)'), { target: { value: '3' } })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
  await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(1))
  expect(JSON.parse(apiFetch.mock.calls[0][2].body)).toEqual({ audioQuotaBytes: 3 * GB })
})
it('hạn mức: không đổi gì thì không gửi, nhập sai thì báo lỗi và không gửi', () => {
  render(table([user({ imageQuotaBytes: 2 * GB })]))
  fireEvent.click(screen.getByRole('button', { name: /Sửa hạn mức/ }))
  fireEvent.change(screen.getByLabelText('Audio (GB)'), { target: { value: '1e3' } })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Nhập số GB')
  fireEvent.change(screen.getByLabelText('Audio (GB)'), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
  expect(apiFetch).not.toHaveBeenCalled()
})
it('khóa bình luận: hiện hạn giờ Việt Nam, gỡ khóa gọi DELETE rồi bỏ cột', async () => {
  apiFetch.mockResolvedValue(undefined)
  render(table([user({ mutedUntil: '2026-12-26T03:05:00.000Z' }), user({ id: 'u3', name: 'Không khóa' })]))
  const [muted, free] = screen.getAllByTestId('admin-user')
  expect(muted).toHaveTextContent('10:05 26/12/2026')
  expect(free.textContent).not.toContain('Gỡ khóa')
  fireEvent.click(screen.getByRole('button', { name: 'Gỡ khóa bình luận của Người khác' }))
  await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/api/v1/admin/users/u2/mute', expect.anything(), { method: 'DELETE' }))
  await waitFor(() => expect(muted.textContent).not.toContain('Gỡ khóa'))
})
it('nút có tên người dùng trong nhãn mang tên riêng cho Sentry, để lịch sử bấm của một lỗi không chứa tên ai', () => {
  render(table([user({ mutedUntil: '2026-12-26T03:05:00.000Z' })]))
  expect(screen.getAllByRole('button', { name: /Người khác/ }).map((b) => b.dataset.sentryComponent)).toEqual(['UserQuota', 'UserUnmute', 'UserBan'])
})
it('khóa tài khoản: hỏi lại và nói rõ hậu quả, PUT, nhãn từ lúc nào; mở khóa thì DELETE và hết nhãn', async () => {
  render(table([user()]))
  const row = screen.getByTestId('admin-user')
  expect(row).not.toHaveTextContent('Đã khóa')
  fireEvent.click(screen.getByRole('button', { name: 'Khóa tài khoản của Người khác' }))
  const dialog = screen.getByRole('dialog', { name: 'Khóa tài khoản “Người khác”?' })
  for (const w of ['đăng xuất khỏi mọi máy', 'không đăng nhập lại được', 'vẫn còn', 'mở khóa', 'hẹn giờ không tự đăng']) expect(dialog).toHaveTextContent(w)
  fireEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }))
  expect(apiFetch).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: 'Khóa tài khoản của Người khác' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Khóa tài khoản' }))
  await waitFor(() => expect(row).toHaveTextContent(/Đã khóa từ \d\d:\d\d \d\d\/\d\d\/\d{4}/))
  expect(apiFetch.mock.calls).toEqual([['/api/v1/admin/users/u2/ban', expect.anything(), { method: 'PUT' }]])
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByRole('button', { name: /^Khóa tài khoản/ })).toBeNull()
  // The report queue and the counts on the same page change with the ban.
  expect(refresh).toHaveBeenCalledTimes(1)

  fireEvent.click(screen.getByRole('button', { name: 'Mở khóa tài khoản của Người khác' }))
  await waitFor(() => expect(row).not.toHaveTextContent('Đã khóa'))
  expect(apiFetch.mock.calls[1]).toEqual(['/api/v1/admin/users/u2/ban', expect.anything(), { method: 'DELETE' }])
  expect(screen.getByRole('button', { name: /^Khóa tài khoản/ })).toBeInTheDocument()
})
it('trang làm mới sau khi khóa: bảng lấy mốc khóa của máy chủ', () => {
  const { rerender } = render(table([user({ bannedAt: '2026-12-29T03:05:00.000Z' })]))
  rerender(table([user({ bannedAt: '2026-12-26T03:05:00.000Z' })]))
  expect(screen.getByTestId('admin-user')).toHaveTextContent('Đã khóa từ 10:05 26/12/2026')
})
it('khóa tài khoản bị từ chối: báo trong hộp, không có nhãn', async () => {
  apiFetch.mockRejectedValue(new Error('Hãy hạ vai trò quản trị viên trước khi khóa'))
  render(table([user()]))
  fireEvent.click(screen.getByRole('button', { name: /^Khóa tài khoản/ }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Khóa tài khoản' }))
  expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Hãy hạ vai trò')
  expect(screen.getByTestId('admin-user')).not.toHaveTextContent('Đã khóa')
  expect(refresh).not.toHaveBeenCalled()
})
it('khóa tài khoản: không có nút ở chính mình và ở admin; admin đang bị khóa vẫn mở được; mod chỉ thấy nhãn', () => {
  const banned = '2026-12-26T03:05:00.000Z'
  const { unmount } = render(table([user({ id: 'u1', role: 'admin' }), user({ id: 'u3', role: 'admin' }), user({ id: 'u4', role: 'mod' }), user({ id: 'u5', role: 'admin', bannedAt: banned })]))
  const buttons = screen.getAllByTestId('admin-user').map((r) => within(r).queryAllByRole('button', { name: /hóa tài khoản/ }).map((b) => b.textContent))
  expect(buttons).toEqual([[], [], ['Khóa tài khoản'], ['Mở khóa']])
  unmount()
  render(<UsersTable viewerId="u1" manage={false} initial={[user({ bannedAt: banned }), user({ id: 'u3' })]} />)
  expect(screen.getAllByTestId('admin-user')[0]).toHaveTextContent('Đã khóa từ 10:05 26/12/2026')
  expect(screen.queryByRole('button')).toBeNull()
})
it('mô tả mặc định lấy từ hằng số dùng chung', () => {
  render(table([user()]))
  fireEvent.click(screen.getByRole('button', { name: /Sửa hạn mức/ }))
  expect(screen.getByText(/ảnh 2 GB, audio 1 GB/)).toBeInTheDocument()
})
it('formatQuota dùng formatGb', () => {
  expect(formatQuota({ usedBytes: 0.5 * GB, limitBytes: 2 * GB })).toBe('0,5 GB / 2 GB')
  expect(formatQuota({ usedBytes: 5 * 1024 ** 2, limitBytes: 100 * 1024 ** 2 })).toBe('5 / 100 MB')
})
it('liên kết tên truyện trùng đủ 44px trên app', () => {
  render(<DuplicatesTable items={[dup]} />)
  expect(screen.getByRole('link', { name: 'Bản hai' }).className).toContain('min-h-11')
})

describe('hàng đợi duyệt', () => {
  const rows = [{ id: 's 1', name: 'Truyện Một', cells: ['Truyện Một', 'Tác giả A'] }, { id: 's2', name: 'Truyện Hai', cells: ['Truyện Hai', 'Tác giả B'] }]
  const queue = (r = rows) => <ModerationQueue title="Truyện chờ duyệt" empty="Không có truyện nào chờ duyệt." base="/api/v1/admin/stories" columns={['Truyện', 'Tác giả']} rows={r} />
  it('rỗng thì hiện câu báo, không có bảng', () => {
    render(queue([]))
    expect(screen.getByText('Không có truyện nào chờ duyệt.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })
  it('duyệt: POST approve, dòng biến mất, làm mới trang', async () => {
    render(queue())
    fireEvent.click(within(screen.getAllByTestId('moderation-row')[0]).getByRole('button', { name: 'Duyệt' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/admin/stories/s%201/approve')
    expect(apiFetch.mock.calls[0][2]).toMatchObject({ method: 'POST' })
    expect(screen.getAllByTestId('moderation-row')).toHaveLength(1)
  })
  it('từ chối: lý do trống báo lỗi và không gửi; có lý do thì gửi note', async () => {
    render(queue())
    fireEvent.click(within(screen.getAllByTestId('moderation-row')[1]).getByRole('button', { name: 'Từ chối' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Truyện Hai')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Từ chối' }))
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('Nhập lý do từ chối')
    expect(apiFetch).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Lý do từ chối'), { target: { value: 'Trùng truyện khác' } })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Từ chối' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/admin/stories/s2/reject')
    expect(apiFetch.mock.calls[0][2]).toMatchObject({ method: 'POST', body: JSON.stringify({ note: 'Trùng truyện khác' }) })
  })
  it('lỗi từ máy chủ hiện ra, dòng còn nguyên', async () => {
    apiFetch.mockRejectedValue(new Error('Truyện không còn chờ duyệt'))
    render(queue())
    fireEvent.click(within(screen.getAllByTestId('moderation-row')[0]).getByRole('button', { name: 'Duyệt' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Truyện không còn chờ duyệt')
    expect(screen.getAllByTestId('moderation-row')).toHaveLength(2)
    expect(refresh).not.toHaveBeenCalled()
  })
})

describe('nhãn 18+ ở bảng duyệt', () => {
  it('tích thì PATCH truyện với adult; lỗi thì trả lại và báo', async () => {
    render(<AdultToggle id="s 1" title="Truyện A" initial={false} />)
    const box = screen.getByRole('checkbox', { name: '18+: Truyện A' })
    fireEvent.click(box)
    await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(1))
    const [path, , init] = apiFetch.mock.calls[0]
    expect(path).toBe('/api/v1/author/stories/s%201')
    expect(init).toMatchObject({ method: 'PATCH', body: JSON.stringify({ adult: true }) })
    await waitFor(() => expect(box).toHaveAttribute('aria-checked', 'true'))
    apiFetch.mockRejectedValueOnce(new Error('Không kết nối được máy chủ'))
    fireEvent.click(box)
    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được máy chủ')
    expect(box).toHaveAttribute('aria-checked', 'true')
  })
})
it('mod: không có hạn mức và nút vai trò, vẫn gỡ khóa được', () => {
  render(<UsersTable viewerId="u1" manage={false} initial={[user({ mutedUntil: '2099-01-01T00:00:00.000Z' })]} />)
  expect(screen.queryByRole('columnheader', { name: /Hạn mức/ })).toBeNull()
  expect(screen.queryByRole('button', { name: /Sửa hạn mức|quyền tác giả/ })).toBeNull()
  expect(screen.getByRole('button', { name: /Gỡ khóa/ })).toBeInTheDocument()
})
