import { renderToStaticMarkup } from 'react-dom/server'
const h = vi.hoisted(() => ({ listUsers: vi.fn(), stories: vi.fn(), applications: vi.fn(), reports: vi.fn(), claims: vi.fn(), overview: vi.fn(), duplicates: vi.fn(), role: 'admin', need: '' }))
vi.mock('@/server/session', () => ({ requireViewer: async (_next: string, role: string) => { h.need = role; return { id: 'u1', role: h.role } } }))
vi.mock('@/server/services/admin', () => ({
  getAdminOverview: h.overview,
  listDuplicates: h.duplicates,
  listUsers: h.listUsers,
  listModerationStories: h.stories,
}))
vi.mock('@/server/services/applications', () => ({ listAuthorApplications: h.applications }))
vi.mock('@/server/services/reports', () => ({ listReports: h.reports }))
vi.mock('@/server/services/claims', () => ({ listClaims: h.claims }))
vi.mock('@/components/admin/ModerationQueue', () => ({ ModerationQueue: () => null }))
vi.mock('@/components/admin/ActionQueue', () => ({ ActionQueue: () => null }))
vi.mock('@/components/admin/UsersTable', () => ({ UsersTable: () => null }))
vi.mock('@/components/admin/DuplicatesTable', () => ({ DuplicatesTable: () => null }))
vi.mock('@/components/admin/StorageUsage', () => ({ StorageUsage: () => null }))

import Page from '@/app/(site)/quan-tri/page'

const res = (page: number) => ({ items: [], page, pageSize: 10, total: 25, hasMore: false })
// 45 items per queue: three pages of 20.
const queue = async ({ page, pageSize }: { page: number; pageSize: number }) => ({ items: [], page, pageSize, total: 45, hasMore: page * pageSize < 45 })
beforeEach(() => {
  h.role = 'admin'
  h.overview.mockReset(); h.overview.mockResolvedValue({ users: 25, stories: 1, chapters: 1, authors: 1, pending: 0, storage: { r2: { imageBytes: 1, audioBytes: 1, limitBytes: 10 }, db: { usedBytes: 1, limitBytes: 10 }, workerRequestsToday: { used: 1, limit: 10 }, blocked: [] } })
  h.duplicates.mockReset(); h.duplicates.mockResolvedValue([])
  h.listUsers.mockReset(); h.listUsers.mockImplementation(async ({ page }: { page: number }) => res(page))
  for (const f of [h.stories, h.applications, h.reports, h.claims]) { f.mockReset(); f.mockImplementation(queue) }
})

it('?trang= vượt trang cuối thì lấy trang cuối', async () => {
  await Page({ searchParams: Promise.resolve({ trang: '99' }) })
  expect(h.listUsers).toHaveBeenLastCalledWith({ page: 3, pageSize: 10 })
})
it('?trang= hợp lệ giữ nguyên, rác là trang 1', async () => {
  await Page({ searchParams: Promise.resolve({ trang: '2' }) })
  expect(h.listUsers).toHaveBeenCalledTimes(1)
  expect(h.listUsers).toHaveBeenLastCalledWith({ page: 2, pageSize: 10 })
  await Page({ searchParams: Promise.resolve({ trang: '1e3x' }) })
  expect(h.listUsers).toHaveBeenLastCalledWith({ page: 1, pageSize: 10 })
})

it('bốn hàng đợi: 20 dòng, mỗi bảng một tham số trang, quá cuối lấy trang cuối', async () => {
  await Page({ searchParams: Promise.resolve({ duyet: '2', don: '9', baocao: 'x', khieunai: '3' }) })
  expect(h.stories).toHaveBeenLastCalledWith({ page: 2, pageSize: 20 })
  expect(h.applications).toHaveBeenLastCalledWith({ page: 3, pageSize: 20 })
  // The queue asks for chapter reports too; /api/v1 leaves them out unless asked.
  expect(h.reports).toHaveBeenLastCalledWith({ page: 1, pageSize: 20, kinds: ['comment', 'review', 'chapter'] })
  expect(h.claims).toHaveBeenLastCalledWith({ page: 3, pageSize: 20 })
})
it('ô tìm người dùng: q đi vào listUsers', async () => {
  await Page({ searchParams: Promise.resolve({ q: 'thu ha' }) })
  expect(h.listUsers).toHaveBeenLastCalledWith({ q: 'thu ha', page: 1, pageSize: 10 })
})

it('mod vào được, chỉ tải các bảng mod dùng', async () => {
  h.role = 'mod'
  const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }))
  expect(h.need).toBe('mod')
  for (const f of [h.overview, h.duplicates, h.applications, h.claims]) expect(f).not.toHaveBeenCalled()
  for (const f of [h.stories, h.reports, h.listUsers]) expect(f).toHaveBeenCalled()
  expect(html).not.toContain('Chờ xử lý')
  expect(html).toContain('Kiểm duyệt')
})
