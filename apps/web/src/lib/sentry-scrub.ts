import type { Breadcrumb, ErrorEvent } from '@sentry/nextjs'

// /dat-lai-mat-khau?token= carries a live reset token (valid 1 h); it must not reach Sentry in URLs, Referer or breadcrumbs.
const TOKEN = /([?&]token=)[^&#]*/g
const strip = (s: string): string => s.replace(TOKEN, '$1[Filtered]')

export function scrubBreadcrumb(b: Breadcrumb): Breadcrumb {
  const d = b.data
  if (d) for (const k of ['from', 'to', 'url']) if (typeof d[k] === 'string') d[k] = strip(d[k])
  return b
}

export function scrubEvent(e: ErrorEvent): ErrorEvent {
  if (e.request?.url) e.request.url = strip(e.request.url)
  const h = e.request?.headers
  if (h) for (const k of Object.keys(h)) h[k] = strip(h[k]!)
  e.breadcrumbs?.forEach(scrubBreadcrumb)
  return e
}
