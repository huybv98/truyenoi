// @vitest-environment node
import { GET } from '@/app/api/cron/cleanup/route'
import { pgRepo } from '@/server/db/repo'
import type { UploadRow } from '@/server/repo'

const storage = vi.hoisted(() => ({ deleteObjects: vi.fn<(keys: string[]) => Promise<string[]>>() }))
vi.mock('@/server/env', () => ({ serverEnv: () => ({ cronSecret: 's' }) }))
vi.mock('@/server/storage', () => storage)
const steps = vi.hoisted(() => ({ order: [] as string[], deliverPushes: vi.fn<() => Promise<void>>(), sendDigests: vi.fn<(now: string, deadline: number) => Promise<void>>() }))
vi.mock('@/server/services/alerts', () => ({ checkUsageAlerts: async () => { steps.order.push('alerts') } }))
vi.mock('@/server/services/push', () => ({ deliverPushes: steps.deliverPushes }))
vi.mock('@/server/services/digest', () => ({ sendDigests: steps.sendDigests }))

const keys = (n: number, tag: string) => Array.from({ length: n }, (_, i) => `page/${tag}-${i}.webp`)
const row = (key: string): UploadRow => ({ key, ownerId: 'u1', kind: 'page', sizeBytes: 10, status: 'orphaned', createdAt: '2026-01-01T00:00:00.000Z' })
const run = () => GET(new Request('http://x/api/cron/cleanup', { headers: { authorization: 'Bearer s' } }))

beforeEach(() => {
  vi.stubEnv('MOCK', '0')
  storage.deleteObjects.mockReset().mockResolvedValue([])
  steps.order = []
  steps.deliverPushes.mockReset().mockImplementation(async () => { steps.order.push('push') })
  steps.sendDigests.mockReset().mockImplementation(async () => { steps.order.push('digest') })
  vi.spyOn(pgRepo, 'deleteUploads').mockImplementation(async (ks) => ks.map(row))
  vi.spyOn(pgRepo, 'deleteRateLimits').mockResolvedValue()
  vi.spyOn(pgRepo, 'deleteNotifications').mockResolvedValue()
  vi.spyOn(pgRepo, 'deleteTickets').mockResolvedValue()
  vi.spyOn(pgRepo, 'deleteSessions').mockResolvedValue()
  vi.spyOn(pgRepo, 'deleteDailyViews').mockResolvedValue()
  vi.spyOn(pgRepo, 'publishDueChapters').mockResolvedValue(0)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

it('cảnh báo, rồi push còn sót, rồi email tóm tắt trong 45 giây đầu; gửi lỗi thì cron vẫn trả kết quả', async () => {
  vi.spyOn(pgRepo, 'listCleanup').mockResolvedValue([])
  const before = Date.now()
  expect((await run()).status).toBe(200)
  expect(steps.order).toEqual(['alerts', 'push', 'digest'])
  const [now, deadline] = steps.sendDigests.mock.calls[0]
  expect(Date.parse(now)).toBeGreaterThanOrEqual(before)
  expect(deadline - before).toBeGreaterThanOrEqual(45_000)
  expect(deadline).toBeLessThanOrEqual(Date.now() + 45_000)
  steps.sendDigests.mockRejectedValue(new Error('smtp'))
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  steps.deliverPushes.mockRejectedValue(new Error('db down'))
  expect((await run()).status).toBe(200)
  expect(log).toHaveBeenCalled()
})

it('dọn theo lô tới khi một lô ít hơn 1000 khóa', async () => {
  const list = vi.spyOn(pgRepo, 'listCleanup').mockResolvedValueOnce(keys(1000, 'a')).mockResolvedValueOnce(keys(3, 'b'))
  const r = await run()
  expect(await r.json()).toEqual({ deleted: 1003 })
  expect(list).toHaveBeenCalledTimes(2)
  expect(storage.deleteObjects.mock.calls.map(([ks]) => ks.length)).toEqual([1000, 3])
})

it('hết 20 giây thì dừng, phần còn lại chờ lần chạy sau', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const list = vi.spyOn(pgRepo, 'listCleanup').mockImplementation(async () => keys(1000, String(Date.now())))
  // Every batch takes 8 s, so the third one ends past the budget.
  storage.deleteObjects.mockImplementation(async () => {
    vi.advanceTimersByTime(8000)
    return []
  })
  const r = await run()
  expect(await r.json()).toEqual({ deleted: 3000 })
  expect(list).toHaveBeenCalledTimes(3)
})

it('kho xóa hỏng một số tệp: ghi lại chúng thành orphaned để lần chạy sau thử lại, rồi dừng vòng lặp', async () => {
  const list = vi.spyOn(pgRepo, 'listCleanup').mockResolvedValue(keys(1000, 'a'))
  const orphans = vi.spyOn(pgRepo, 'insertOrphans').mockResolvedValue()
  storage.deleteObjects.mockResolvedValueOnce(['page/a-1.webp'])
  const r = await run()
  expect(await r.json()).toEqual({ deleted: 999 })
  expect(orphans).toHaveBeenCalledWith([row('page/a-1.webp')])
  // The re-inserted rows would be listed again at once, so the run stops instead of hammering a failing store.
  expect(list).toHaveBeenCalledTimes(1)
})

it('xóa lượt đọc theo ngày cũ hơn 35 ngày, tính theo ngày giờ Việt Nam', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  // 20:00 UTC on Dec 13 is already Dec 14 in Vietnam, so the cut-off is 35 days before Dec 14.
  vi.setSystemTime(new Date('2026-12-13T20:00:00Z'))
  vi.spyOn(pgRepo, 'listCleanup').mockResolvedValue([])
  await run()
  expect(pgRepo.deleteDailyViews).toHaveBeenCalledWith('2026-11-09')
})

it('xóa phiếu gửi của app cũ hơn 24 giờ, dù server có gửi cho app hay không', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T20:00:00Z'))
  vi.spyOn(pgRepo, 'listCleanup').mockResolvedValue([])
  await run()
  expect(pgRepo.deleteTickets).toHaveBeenCalledExactlyOnceWith('2026-12-12T20:00:00.000Z')
})

it('xóa phiên hết hạn quá 30 ngày trước khi gửi thông báo còn chờ', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-31T20:00:00Z'))
  vi.spyOn(pgRepo, 'listCleanup').mockResolvedValue([])
  vi.spyOn(pgRepo, 'deleteSessions').mockImplementation(async () => { steps.order.push('sessions') })
  await run()
  expect(pgRepo.deleteSessions).toHaveBeenCalledExactlyOnceWith('2026-12-01T20:00:00.000Z')
  expect(steps.order).toEqual(['sessions', 'alerts', 'push', 'digest'])
})

it('đăng các chương hẹn giờ đã tới giờ', async () => {
  vi.spyOn(pgRepo, 'listCleanup').mockResolvedValue([])
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T17:00:00.000Z'))
  expect((await run()).status).toBe(200)
  expect(pgRepo.publishDueChapters).toHaveBeenCalledWith('2026-12-13T17:00:00.000Z')
})
