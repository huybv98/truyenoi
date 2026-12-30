import { and, asc, count, eq, ne, or, sql, type SQLWrapper } from 'drizzle-orm'
import { AppError } from '@truyenoi/api/errors'
import { ADMIN_NOT_BANNED_MESSAGE } from '@/server/auth-policy'
import { db } from '@/server/db/client'
import { mediaUrl } from '@/server/media-url'
import { session, user, userReports } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { mergeReaderSettings } from '@truyenoi/api/reader-settings'
import type { AdminUser } from '@truyenoi/api/types'
import { escapeLike, iso } from './map'
import { attachKeys, releaseKeys } from './uploads'

// The same steps as norm() in packages/api/src/text.ts, in SQL: Better Auth writes user rows, so there is no stored normalized column.
// shortcut: no index behind it, so it scans the user table; add a normalized column if the admin list grows large.
const normSql = (col: SQLWrapper) =>
  sql`btrim(regexp_replace(lower(translate(regexp_replace(normalize(${col}, NFD), ${'[̀-ͯ]'}, '', 'g'), 'đĐ', 'dD')), '\\s+', ' ', 'g'))`
const matches = (col: SQLWrapper, nq: string) => sql`${normSql(col)} like ${`%${escapeLike(nq)}%`} escape '\\'`

const userCols = { id: user.id, name: user.name, email: user.email, role: user.role, imageQuotaBytes: user.imageQuotaBytes, audioQuotaBytes: user.audioQuotaBytes, mutedUntil: user.mutedUntil, bannedAt: user.bannedAt }
type Times = 'mutedUntil' | 'bannedAt'
const toAdminUser = <T extends Record<Times, Date | null>>({ mutedUntil, bannedAt, ...r }: T): Omit<T, Times> & Pick<AdminUser, Times> =>
  ({ ...r, mutedUntil: mutedUntil && iso(mutedUntil), bannedAt: bannedAt && iso(bannedAt) })

// The uploaded picture wins over the Google one; comments and reviews pick it the same way (map.ts).
export const avatarOf = (avatarKey: string | null, image: string | null): string | null => (avatarKey ? mediaUrl(avatarKey) : image)

export const userMethods: Pick<Repo, 'findUser' | 'findUserByEmail' | 'queryUsers' | 'updateUser' | 'banUser' | 'updateProfile' | 'setShowAdult' | 'saveReaderSettings'> = {
  async findUser(id) {
    const [r] = await db().select({ ...userCols, showAdult: user.showAdult, readerSettings: user.readerSettings, avatarKey: user.avatarKey, authorName: user.authorName, image: user.image }).from(user).where(eq(user.id, id))
    if (!r) return null
    const { image, ...rest } = toAdminUser(r)
    return { ...rest, avatarUrl: avatarOf(r.avatarKey, image) }
  },
  async findUserByEmail(email) {
    const [r] = await db().select(userCols).from(user).where(eq(user.email, email))
    return r ? toAdminUser(r) : null
  },
  // Sign-up order, like mock mode's list order.
  async queryUsers(o) {
    const where = and(o.nq ? or(matches(user.name, o.nq), matches(user.email, o.nq)) : undefined, o.role ? eq(user.role, o.role) : undefined)
    const [rows, [{ total }]] = await Promise.all([
      db().select(userCols).from(user).where(where).orderBy(asc(user.createdAt), asc(user.id)).limit(o.pageSize).offset((o.page - 1) * o.pageSize),
      db().select({ total: count() }).from(user).where(where),
    ])
    return { rows: rows.map(toAdminUser), total }
  },
  async updateUser(id, patch) {
    const [r] = await db().update(user).set({ ...patch, updatedAt: new Date() }).where(eq(user.id, id)).returning(userCols)
    return r ? toAdminUser(r) : null
  },
  // The person is locked first, as in muteReported and deleteAccount. A sign-in that stores its session after the delete below
  // waits for this lock and then ends that session itself (session hook in auth.ts).
  async banUser(id, at) {
    return db().transaction(async (tx) => {
      if (!(await tx.select({ id: user.id }).from(user).where(eq(user.id, id)).for('no key update')).length) return false
      const banned = await tx.update(user).set({ bannedAt: sql`coalesce(${user.bannedAt}, ${at}::timestamptz)`, updatedAt: new Date() })
        .where(and(eq(user.id, id), ne(user.role, 'admin'))).returning({ id: user.id })
      if (!banned.length) throw new AppError('CONFLICT', 409, ADMIN_NOT_BANNED_MESSAGE)
      await tx.delete(session).where(eq(session.userId, id))
      await tx.delete(userReports).where(eq(userReports.reportedId, id))
      return true
    })
  },
  // The row lock orders two saves of one user, so each releases exactly the key it replaced.
  async updateProfile(id, p) {
    await db().transaction(async (tx) => {
      const [old] = await tx.select({ avatarKey: user.avatarKey }).from(user).where(eq(user.id, id)).for('update')
      if (!old) return
      await tx.update(user).set({ name: p.name, avatarKey: p.avatarKey, authorName: p.authorName, updatedAt: new Date() }).where(eq(user.id, id))
      if (p.avatarKey !== undefined && p.avatarKey !== old.avatarKey) {
        await attachKeys(tx, [p.avatarKey])
        await releaseKeys(tx, [old.avatarKey])
      }
    })
  },
  async setShowAdult(id, on) {
    await db().update(user).set({ showAdult: on, updatedAt: new Date() }).where(eq(user.id, id))
  },
  // The row is locked while the per-part merge runs, so a concurrent save cannot slip between the time check and the write.
  async saveReaderSettings(id, s) {
    return db().transaction(async (tx) => {
      const [cur] = await tx.select({ s: user.readerSettings }).from(user).where(eq(user.id, id)).for('update')
      if (!cur) return s
      const next = mergeReaderSettings(cur.s, s)
      await tx.update(user).set({ readerSettings: next }).where(eq(user.id, id))
      return next
    })
  },
}
