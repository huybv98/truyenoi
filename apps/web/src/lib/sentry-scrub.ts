import type { Breadcrumb, ErrorEvent } from '@sentry/nextjs'

// What follows the path of an address is what people typed (an email searched for), a signature or, on
// /dat-lai-mat-khau?token=, a live reset token. The SDK leaves it out of the addresses it builds itself (urlQueryParams below).
const cut = (s: string): string => s.split(/[?#]/, 1)[0]

export function scrubBreadcrumb(b: Breadcrumb): Breadcrumb {
  const d = b.data
  if (d) for (const k of ['from', 'to', 'url']) if (typeof d[k] === 'string') d[k] = cut(d[k])
  // Sent by the server: whoever knows the path of a push address can send to it. Only 'https://host' stays.
  if (b.category === 'http' && typeof d?.url === 'string') d.url = d.url.split('/', 3).join('/')
  return b
}

export function scrubEvent(e: ErrorEvent): ErrorEvent {
  if (e.request?.url) e.request.url = cut(e.request.url)
  const h = e.request?.headers
  if (h) for (const k of Object.keys(h)) if (k.toLowerCase() === 'referer') h[k] = cut(h[k]!)
  e.breadcrumbs?.forEach(scrubBreadcrumb)
  return e
}

// For the server and the browser alike: the privacy page says that personal data is taken out before an error is sent.
export const sentryOptions = {
  tracesSampleRate: 0,
  dataCollection: {
    // The IP address.
    userInfo: false,
    urlQueryParams: false,
    // The body that made a route fail holds the comment, the password or the push token that was sent.
    httpBodies: [],
    // Others repeat the address of the page (next-router-state-tree) or tell the city (x-vercel-ip-city).
    httpHeaders: { allow: ['user-agent', 'referer', 'content-type'] },
  },
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
}
