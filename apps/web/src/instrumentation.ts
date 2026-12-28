import * as Sentry from '@sentry/nextjs'
import { sentryOptions } from '@/lib/sentry-scrub'

// Server side; the browser initialises in instrumentation-client.ts. No DSN, no Sentry.
// Env is read here, not at import, so the mock deploy (no backend env) never touches it.
export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !process.env.SENTRY_DSN) return
  Sentry.init({ dsn: process.env.SENTRY_DSN, ...sentryOptions })
}

export const onRequestError = Sentry.captureRequestError
