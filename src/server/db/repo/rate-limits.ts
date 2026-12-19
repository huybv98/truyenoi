import { lt, sql } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { rateLimits } from '@/server/db/schema'
import type { Repo } from '@/server/repo'

export const rateLimitMethods: Pick<Repo, 'hitRateLimit' | 'deleteRateLimits'> = {
  // One upsert on the (key, windowStart) primary key: concurrent hits queue on the row, so no count is lost or repeated.
  async hitRateLimit(key, windowSec, now, by = 1) {
    const windowMs = windowSec * 1000
    const windowStart = new Date(Math.floor(Date.parse(now) / windowMs) * windowMs)
    const [r] = await db().insert(rateLimits).values({ key, windowStart, count: by })
      .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + ${by}` } })
      .returning({ count: rateLimits.count })
    return r.count
  },
  async deleteRateLimits(before) {
    await db().delete(rateLimits).where(lt(rateLimits.windowStart, new Date(before)))
  },
}
