import { sql } from 'drizzle-orm'
import { db } from '@/server/db/client'

// Polled outside the blocker's transaction: pg_stat_activity is frozen for the rest of a transaction once read.
export async function waitForLockWaiters(n: number) {
  for (let i = 0; i < 200; i++) {
    const { rows: [r] } = await db().execute<{ n: number }>(sql`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)
    if (r.n >= n) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  throw new Error(`timed out waiting for ${n} lock waiters`)
}
