import { and, eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { notifications, usageAlerts } from '@/server/db/schema'
import { getRepo } from '@/server/repo'
import { checkUsageAlerts } from '@/server/services/alerts'

// No CF_* env in tests; the worker alert needs a number above 90%.
vi.mock('@/server/cloudflare', () => ({ workerRequestsToday: async () => 90_000 }))

const GiB = 1024 ** 3
const alertRows = and(eq(notifications.kind, 'system'), eq(notifications.href, '/quan-tri'))

// Real pool connections (no per-test rollback), so the alerts and notices written here are removed again.
afterEach(async () => {
  vi.restoreAllMocks()
  await db().delete(usageAlerts)
  await db().delete(notifications).where(alertRows)
})

it('hai lần cron chạy trùng nhau: mỗi admin chỉ nhận một thông báo cho mỗi loại', async () => {
  const repo = getRepo()
  vi.spyOn(repo, 'storageUsed').mockResolvedValue({ image: 9 * GiB, audio: 0 })
  vi.spyOn(repo, 'dbSizeBytes').mockResolvedValue(0.9 * 0.5 * GiB)
  const now = new Date().toISOString()
  await Promise.all([checkUsageAlerts(now), checkUsageAlerts(now)])
  const admins = (await repo.queryUsers({ role: 'admin', page: 1, pageSize: 50 })).rows
  expect(admins.length).toBeGreaterThan(0)
  const rows = await db().select({ userId: notifications.userId, text: notifications.text }).from(notifications).where(alertRows)
  for (const a of admins) expect(rows.filter((r) => r.userId === a.id)).toHaveLength(3)
  expect(rows).toHaveLength(3 * admins.length)
})
