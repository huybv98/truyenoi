// @vitest-environment node
import { pgRepo } from '@/server/db/repo'

const storage = vi.hoisted(() => ({ deleteObjects: vi.fn<(keys: string[]) => Promise<void>>() }))
vi.mock('@/server/env', () => ({ serverEnv: () => ({ cronSecret: 's' }) }))
vi.mock('@/server/storage', () => storage)
vi.mock('@/server/services/alerts', () => ({ checkUsageAlerts: async () => {} }))

const keys = (n: number, tag: string) => Array.from({ length: n }, (_, i) => `page/${tag}-${i}.webp`)
const run = async () => {
  const { GET } = await import('@/app/api/cron/cleanup/route')
  return GET(new Request('http://x/api/cron/cleanup', { headers: { authorization: 'Bearer s' } }))
}

beforeEach(() => {
  vi.stubEnv('MOCK', '0')
  storage.deleteObjects.mockReset()
  vi.spyOn(pgRepo, 'deleteUploads').mockImplementation(async (ks) => ks)
  vi.spyOn(pgRepo, 'deleteRateLimits').mockResolvedValue()
  vi.spyOn(pgRepo, 'deleteNotifications').mockResolvedValue()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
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
  storage.deleteObjects.mockImplementation(async () => { vi.advanceTimersByTime(8000) })
  const r = await run()
  expect(await r.json()).toEqual({ deleted: 3000 })
  expect(list).toHaveBeenCalledTimes(3)
})
