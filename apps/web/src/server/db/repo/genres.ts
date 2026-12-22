import { asc, count, eq, sql } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { genres, storyGenres } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { conflictOn } from './map'

export const GENRE_TAKEN = 'Thể loại này đã có'

export const genreMethods: Pick<Repo, 'insertGenre' | 'renameGenre' | 'reorderGenres' | 'deleteGenre'> = {
  // A savepoint, so losing the slug to a concurrent insert does not abort a caller's surrounding transaction.
  async insertGenre(g) {
    await db().transaction((tx) => tx.insert(genres).values({ ...g, position: sql`(select coalesce(max(${genres.position}), 0) + 1 from ${genres})` }))
      .catch(conflictOn('genres_pkey', GENRE_TAKEN))
  },
  async renameGenre(slug, name) {
    return (await db().update(genres).set({ name }).where(eq(genres.slug, slug)).returning({ slug: genres.slug })).length > 0
  },
  // The table lock makes the "same set" check and the writes one step against a concurrent insert or delete.
  async reorderGenres(slugs) {
    return db().transaction(async (tx) => {
      await tx.execute(sql`lock table ${genres} in share row exclusive mode`)
      const current = (await tx.select({ slug: genres.slug }).from(genres).orderBy(asc(genres.slug))).map((g) => g.slug)
      if (slugs.length !== current.length || [...slugs].sort().join('\n') !== [...current].sort().join('\n')) return false
      for (const [i, slug] of slugs.entries()) await tx.update(genres).set({ position: i + 1 }).where(eq(genres.slug, slug))
      return true
    })
  },
  // The row lock waits for a story being saved with this genre (its foreign-key check holds a share lock on the row),
  // so the count sees it; a story saved after the delete fails its foreign key instead (author service turns that into a 400).
  async deleteGenre(slug) {
    return db().transaction(async (tx) => {
      const [g] = await tx.select({ slug: genres.slug }).from(genres).where(eq(genres.slug, slug)).for('update')
      if (!g) return null
      const [{ n }] = await tx.select({ n: count() }).from(storyGenres).where(eq(storyGenres.genreSlug, slug))
      if (n === 0) await tx.delete(genres).where(eq(genres.slug, slug))
      return n
    })
  },
}
