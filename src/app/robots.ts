import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  // Pages under these paths also set robots noindex (belt and braces): disallow saves crawl budget, noindex covers links that reach them anyway.
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api', '/tac-gia', '/quan-tri', '/toi', '/tu-truyen'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
