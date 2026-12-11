import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'
import { queryStories } from '@/server/services/stories'

// Rendered per request: the story list comes from the repo and can change.
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [{ url: SITE_URL }, { url: `${SITE_URL}/kham-pha` }]
  // pageSize is capped at 50 by the service, so page until hasMore is false.
  for (let page = 1; ; page++) {
    const r = await queryStories({ page, pageSize: 50 })
    for (const s of r.items) entries.push({ url: `${SITE_URL}/truyen/${s.slug}`, lastModified: s.updatedAt })
    if (!r.hasMore) break
  }
  return entries
}
