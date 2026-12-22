import type { MetadataRoute } from 'next'

// Every page sits behind the login wall, so crawlers have nothing to index and there is no sitemap.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } }
}
