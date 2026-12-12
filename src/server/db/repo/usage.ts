import { sql } from 'drizzle-orm'
import { db } from '@/server/db/client'
import type { Repo } from '@/server/repo'

export const usageMethods: Pick<Repo, 'adminCounts' | 'dbSizeBytes'> = {
  // Every chapter row counts, drafts included, as in mock mode.
  async adminCounts() {
    const { rows: [r] } = await db().execute<{ users: number; stories: number; chapters: number; authors: number }>(sql`select
      (select count(*)::int from "user") as users, (select count(*)::int from stories) as stories,
      (select count(*)::int from chapters) as chapters, (select count(distinct author_id)::int from stories) as authors`)
    return r
  },
  async dbSizeBytes() {
    const { rows: [r] } = await db().execute<{ size: string }>(sql`select pg_database_size(current_database()) as size`)
    return Number(r.size)
  },
}
