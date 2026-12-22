import { eq } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { rateLimits } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// Runs on real pool connections (no per-test rollback), so every test removes its rows.
const KEY = `test:${crypto.randomUUID()}`

afterEach(async () => {
  await db().delete(rateLimits).where(eq(rateLimits.key, KEY))
})

it('nhiều lượt cùng lúc trên nhiều kết nối đếm đủ, mỗi lượt một số khác nhau', async () => {
  const now = new Date().toISOString()
  // More calls than one connection, so the pool spreads them over several and a read-then-write would repeat a count.
  const counts = await Promise.all(Array.from({ length: 10 }, () => getRepo().hitRateLimit(KEY, 60, now)))
  expect(counts.toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
})
