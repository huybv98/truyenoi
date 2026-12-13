import { and, asc, count, eq, isNull, or, sql, type SQLWrapper } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { user } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { escapeLike } from './map'

// The same steps as norm() in src/lib/text.ts, in SQL: Better Auth writes user rows, so there is no stored normalized column.
// shortcut: no index behind it, so it scans the user table; add a normalized column if the admin list grows large.
const normSql = (col: SQLWrapper) =>
  sql`btrim(regexp_replace(lower(translate(regexp_replace(normalize(${col}, NFD), ${'[̀-ͯ]'}, '', 'g'), 'đĐ', 'dD')), '\\s+', ' ', 'g'))`
const matches = (col: SQLWrapper, nq: string) => sql`${normSql(col)} like ${`%${escapeLike(nq)}%`} escape '\\'`

const userCols = { id: user.id, name: user.name, email: user.email, role: user.role, imageQuotaBytes: user.imageQuotaBytes, audioQuotaBytes: user.audioQuotaBytes }

export const userMethods: Pick<Repo, 'findUser' | 'findUserByEmail' | 'queryUsers' | 'updateUser' | 'setShowAdult' | 'saveReaderSettings'> = {
  async findUser(id) {
    const [r] = await db().select({ ...userCols, showAdult: user.showAdult, readerSettings: user.readerSettings }).from(user).where(eq(user.id, id))
    return r ?? null
  },
  async findUserByEmail(email) {
    const [r] = await db().select(userCols).from(user).where(eq(user.email, email))
    return r ?? null
  },
  // Sign-up order, like mock mode's list order.
  async queryUsers(o) {
    const where = and(o.nq ? or(matches(user.name, o.nq), matches(user.email, o.nq)) : undefined, o.role ? eq(user.role, o.role) : undefined)
    const [rows, [{ total }]] = await Promise.all([
      db().select(userCols).from(user).where(where).orderBy(asc(user.createdAt), asc(user.id)).limit(o.pageSize).offset((o.page - 1) * o.pageSize),
      db().select({ total: count() }).from(user).where(where),
    ])
    return { rows, total }
  },
  async updateUser(id, patch) {
    const [r] = await db().update(user).set({ ...patch, updatedAt: new Date() }).where(eq(user.id, id)).returning(userCols)
    return r ?? null
  },
  async setShowAdult(id, on) {
    await db().update(user).set({ showAdult: on, updatedAt: new Date() }).where(eq(user.id, id))
  },
  // One conditional statement, so a concurrent save cannot slip between the time check and the write. jsonb || keeps a part s leaves out.
  async saveReaderSettings(id, s) {
    const newer = or(isNull(user.readerSettings), sql`(${user.readerSettings}->>'updatedAt')::timestamptz <= ${s.updatedAt}::timestamptz`)
    const [r] = await db().update(user)
      .set({ readerSettings: sql`coalesce(${user.readerSettings}, '{}'::jsonb) || ${JSON.stringify(s)}::jsonb` })
      .where(and(eq(user.id, id), newer)).returning({ s: user.readerSettings })
    if (r?.s) return r.s
    const [cur] = await db().select({ s: user.readerSettings }).from(user).where(eq(user.id, id))
    return cur?.s ?? s
  },
}
