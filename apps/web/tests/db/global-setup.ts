import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'
import { seedDatabase } from '../../scripts/seed'
import { ensureBucket } from '../../src/server/storage'

export default async function setup() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 })
  try {
    await migrate(drizzle(pool), { migrationsFolder: 'drizzle' })
  } finally {
    await pool.end()
  }
  // Every run starts from the mock dataset; per-test transactions roll back on top of it.
  await seedDatabase({ assets: false })
  // Upload tests put real files; seed files themselves are not needed (assets: false).
  await ensureBucket()
}
