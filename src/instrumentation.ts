import * as Sentry from '@sentry/nextjs'

// Server only; the browser side waits for the integration phase. No DSN, no Sentry.
// Env is read here, not at import, so the mock deploy (no backend env) never touches it.
export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !process.env.SENTRY_DSN) return
  Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0 })
}

export const onRequestError = Sentry.captureRequestError
