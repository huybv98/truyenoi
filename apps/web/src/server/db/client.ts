import { DrizzleQueryError } from 'drizzle-orm'
import { drizzle, NodePgPreparedQuery, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { DatabaseError, Pool } from 'pg'
import { serverEnv } from '@/server/env'
import * as schema from '@/server/db/schema'

// A transaction has the same query API plus savepoint-based transaction(), so tests can run repo code inside one.
export type Db = Pick<NodePgDatabase<typeof schema>, 'select' | 'insert' | 'update' | 'delete' | 'execute' | 'transaction' | 'query'>

function withoutValues({ query, params, cause }: DrizzleQueryError): DrizzleQueryError {
  if (cause instanceof DatabaseError) {
    // Key (email)=(…) already exists. / JSON data, line 1: {… Of a deadlock they name only processes and tables, and nothing else does.
    if (cause.code !== '40P01') cause.detail = cause.where = undefined
    // invalid input syntax for type integer: "…"
    for (const p of params) for (const k of ['message', 'stack'] as const) cause[k] = cause[k]?.replaceAll(`"${p}"`, '"…"') ?? ''
  }
  return new DrizzleQueryError(query, [], cause)
}

// The error of a failed query carries the values it ran with: emails, comment texts, push and session tokens. Routes, jobs,
// Better Auth and Next (for a page) all write errors to the log, and Sentry takes a copy, so the values go here, where every
// query passes. Drizzle has no hook for it.
const { execute } = NodePgPreparedQuery.prototype
NodePgPreparedQuery.prototype.execute = async function (...args) {
  try { return await execute.apply(this, args) } catch (e) { throw e instanceof DrizzleQueryError ? withoutValues(e) : e }
}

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
