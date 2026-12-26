import * as Sentry from '@sentry/nextjs'
import { scrubBreadcrumb, scrubEvent } from '@/lib/sentry-scrub'

// Server side; the browser initialises in instrumentation-client.ts. No DSN, no Sentry.
// Env is read here, not at import, so the mock deploy (no backend env) never touches it.
export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !process.env.SENTRY_DSN) return
  // No bodies: the one that made a route fail holds the comment, the password or the push token that was sent.
  Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0, dataCollection: { httpBodies: [] }, beforeSend: scrubEvent, beforeBreadcrumb: scrubBreadcrumb })
}

export const onRequestError = Sentry.captureRequestError
