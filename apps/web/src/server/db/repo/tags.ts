import { asc, eq, sql } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { storyTags, tags } from '@/server/db/schema'
import type { Repo } from '@/server/repo'
import { escapeLike } from './map'

export const tagMethods: Pick<Repo, 'storyTags' | 'setStoryTags' | 'searchTags'> = {
  async storyTags(storyId) {
    return db().select({ slug: tags.slug, name: tags.name }).from(storyTags).innerJoin(tags, eq(tags.slug, storyTags.tagSlug))
      .where(eq(storyTags.storyId, storyId)).orderBy(asc(storyTags.position))
  },
  // on conflict do nothing: a tag another story added first (even concurrently) keeps its name, and this one links to it.
  async setStoryTags(storyId, list) {
    await db().transaction(async (tx) => {
      if (list.length) await tx.insert(tags).values(list.map((t) => ({ slug: t.slug, name: t.name }))).onConflictDoNothing()
      await tx.delete(storyTags).where(eq(storyTags.storyId, storyId))
      if (list.length) await tx.insert(storyTags).values(list.map((t, position) => ({ storyId, tagSlug: t.slug, position })))
    })
  },
  async searchTags(part, limit) {
    const { rows } = await db().execute<{ slug: string; name: string }>(sql`select t.slug, t.name from ${tags} t join ${storyTags} st on st.tag_slug = t.slug
      where t.slug like ${`%${escapeLike(part)}%`} escape '\\' group by t.slug, t.name order by count(*) desc, t.slug collate "C" limit ${limit}`)
    return rows
  },
}
