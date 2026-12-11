// Fallback keeps canonical/sitemap URLs absolute when SITE_URL is missing (local dev).
export const SITE_URL = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '')
