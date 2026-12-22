import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { serverEnv } from '@/server/env'
import * as schema from '@/server/db/schema'

// A transaction has the same query API plus savepoint-based transaction(), so tests can run repo code inside one.
export type Db = Pick<NodePgDatabase<typeof schema>, 'select' | 'insert' | 'update' | 'delete' | 'execute' | 'transaction' | 'query'>

let pool: Pool | undefined
let real: NodePgDatabase<typeof schema> | undefined
let override: Db | null = null

// Lazy so importing this module in mock mode never reads env or opens a connection.
// Ignores the test override: long-lived holders (Better Auth) must not keep a transaction that a test rolls back.
export function baseDb(): NodePgDatabase<typeof schema> {
  if (!real) {
    pool = new Pool({ connectionString: serverEnv().databaseUrl, max: 5 })
    // An idle client can error (e.g. Postgres restarts); without a listener Node treats it as uncaught and exits.
    pool.on('error', (e) => console.error('[db] idle client error', e))
    real = drizzle(pool, { schema, casing: 'snake_case' })
  }
  return real
}

export const db = (): Db => override ?? baseDb()

export function setDbOverride(d: Db | null): void {
  override = d
}

export async function closeDb(): Promise<void> {
  await pool?.end()
  pool = undefined
  real = undefined
}
