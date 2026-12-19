const h = vi.hoisted(() => ({ listUsers: vi.fn(), stories: vi.fn(), applications: vi.fn(), reports: vi.fn(), claims: vi.fn() }))
vi.mock('@/server/session', () => ({ requireViewer: async () => ({ id: 'u1', role: 'admin' }) }))
vi.mock('@/server/services/admin', () => ({
  getAdminOverview: async () => ({ users: 25, stories: 1, chapters: 1, authors: 1, pending: 0, storage: { r2: { imageBytes: 1, audioBytes: 1, limitBytes: 10 }, db: { usedBytes: 1, limitBytes: 10 }, workerRequestsToday: { used: 1, limit: 10 }, blocked: [] } }),
  listDuplicates: async () => [],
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
  expect(h.reports).toHaveBeenLastCalledWith({ page: 1, pageSize: 20 })
  expect(h.claims).toHaveBeenLastCalledWith({ page: 3, pageSize: 20 })
})
it('ô tìm người dùng: q đi vào listUsers', async () => {
  await Page({ searchParams: Promise.resolve({ q: 'thu ha' }) })
  expect(h.listUsers).toHaveBeenLastCalledWith({ q: 'thu ha', page: 1, pageSize: 10 })
})
