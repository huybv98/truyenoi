const h = vi.hoisted(() => ({ listUsers: vi.fn() }))
vi.mock('@/server/session', () => ({ requireViewer: async () => ({ id: 'u1', role: 'admin' }) }))
vi.mock('@/server/services/admin', () => ({
  getAdminOverview: async () => ({ users: 25, stories: 1, chapters: 1, authors: 1, pending: 0, storage: { r2: { imageBytes: 1, audioBytes: 1, limitBytes: 10 }, db: { usedBytes: 1, limitBytes: 10 }, workerRequestsToday: { used: 1, limit: 10 }, blocked: [] } }),
  listDuplicates: async () => [],
  listUsers: h.listUsers,
  listModerationStories: async () => ({ items: [], page: 1, pageSize: 50, total: 0, hasMore: false }),
}))
vi.mock('@/server/services/applications', () => ({ listAuthorApplications: async () => ({ items: [], page: 1, pageSize: 50, total: 0, hasMore: false }) }))
vi.mock('@/server/services/reports', () => ({ listReports: async () => ({ items: [], page: 1, pageSize: 50, total: 0, hasMore: false }) }))
vi.mock('@/server/services/claims', () => ({ listClaims: async () => ({ items: [], page: 1, pageSize: 50, total: 0, hasMore: false }) }))
vi.mock('@/components/admin/ModerationQueue', () => ({ ModerationQueue: () => null }))
vi.mock('@/components/admin/ActionQueue', () => ({ ActionQueue: () => null }))
vi.mock('@/components/admin/UsersTable', () => ({ UsersTable: () => null }))
vi.mock('@/components/admin/DuplicatesTable', () => ({ DuplicatesTable: () => null }))
vi.mock('@/components/admin/StorageUsage', () => ({ StorageUsage: () => null }))

import Page from '@/app/(site)/quan-tri/page'

const res = (page: number) => ({ items: [], page, pageSize: 10, total: 25, hasMore: false })
beforeEach(() => { h.listUsers.mockReset(); h.listUsers.mockImplementation(async ({ page }: { page: number }) => res(page)) })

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
