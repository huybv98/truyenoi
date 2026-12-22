import * as Sentry from '@sentry/nextjs'
import { scrubBreadcrumb, scrubEvent } from '@/lib/sentry-scrub'

// NEXT_PUBLIC_ vars are inlined at build time, so the DSN must be set before `next build`. No DSN, no Sentry.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
if (dsn) Sentry.init({ dsn, tracesSampleRate: 0, beforeSend: scrubEvent, beforeBreadcrumb: scrubBreadcrumb })

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
