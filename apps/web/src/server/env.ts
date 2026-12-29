import { createPrivateKey } from 'node:crypto'
import { z } from 'zod'

export interface ServerEnv {
  databaseUrl: string
  betterAuthSecret: string
  siteUrl: string
  s3: { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string }
  mediaBaseUrl: string
  cronSecret: string
  google?: { clientId: string; clientSecret: string }
  apple?: { clientId: string; teamId: string; keyId: string; privateKey: string; bundleId: string }
  smtp?: { url: string; from: string }
  cloudflare?: { accountId: string; apiToken: string; workerName: string }
  sentryDsn?: string
  vapid?: { publicKey: string; privateKey: string }
  expoAccessToken?: string
  digestDailyMax: number // digest emails per UTC day; 0 turns them off
}

const REQUIRED = [
  'DATABASE_URL', 'BETTER_AUTH_SECRET', 'SITE_URL', 'S3_ENDPOINT', 'S3_REGION', 'S3_BUCKET',
  'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'MEDIA_BASE_URL', 'CRON_SECRET',
] as const

const nonEmpty = z.string().min(1)
const httpUrl = z.url({ protocol: /^https?$/ })
// Shape checks beyond "set", so a typo fails at startup instead of on the first request that uses it.
const RULES: Partial<Record<(typeof REQUIRED)[number], z.ZodType>> = {
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  BETTER_AUTH_SECRET: z.string().min(32),
  SITE_URL: httpUrl,
  S3_ENDPOINT: httpUrl,
  MEDIA_BASE_URL: httpUrl,
}

// Apple's .p8 file: a P-256 key in PEM.
function isAppleKey(pem: string): boolean {
  try {
    return createPrivateKey(pem).asymmetricKeyDetails?.namedCurve === 'prime256v1'
  } catch {
    return false
  }
}

// Pure on purpose: callers pass a source, so tests never touch process.env.
export function parseServerEnv(src: Record<string, string | undefined>): ServerEnv {
  const bad: string[] = REQUIRED.filter((k) => !(RULES[k] ?? nonEmpty).safeParse(src[k]).success)
  const digestMax = src.DIGEST_DAILY_MAX || '70' // leaves 30 for password resets on a service that allows 100 a day
  if (!/^\d+$/.test(digestMax)) bad.push('DIGEST_DAILY_MAX')
  const v = (k: string) => src[k] as string
  // An optional group is on only when every variable in it is set.
  const group = <T>(keys: string[], make: () => T): T | undefined =>
    keys.every((k) => nonEmpty.safeParse(src[k]).success) ? make() : undefined
  const apple = group(['APPLE_CLIENT_ID', 'APPLE_TEAM_ID', 'APPLE_KEY_ID', 'APPLE_PRIVATE_KEY', 'APPLE_BUNDLE_ID'], () => ({
    clientId: v('APPLE_CLIENT_ID'), teamId: v('APPLE_TEAM_ID'), keyId: v('APPLE_KEY_ID'), bundleId: v('APPLE_BUNDLE_ID'),
    privateKey: v('APPLE_PRIVATE_KEY').replaceAll('\\n', '\n'), // a PEM pasted as one line
  }))
  // Checked here: sign-in never uses the key, so a bad one would show only when somebody deletes an account.
  if (apple && !isAppleKey(apple.privateKey)) bad.push('APPLE_PRIVATE_KEY')
  if (bad.length) throw new Error(`Missing or invalid env: ${bad.join(', ')}`)
  return {
    databaseUrl: v('DATABASE_URL'),
    betterAuthSecret: v('BETTER_AUTH_SECRET'),
    siteUrl: v('SITE_URL'),
    s3: { endpoint: v('S3_ENDPOINT'), region: v('S3_REGION'), bucket: v('S3_BUCKET'), accessKeyId: v('S3_ACCESS_KEY_ID'), secretAccessKey: v('S3_SECRET_ACCESS_KEY') },
    // media-url.ts appends '/<key>'; a trailing slash would give '//cover/...', which the Worker serves as 404.
    mediaBaseUrl: v('MEDIA_BASE_URL').replace(/\/+$/, ''),
    cronSecret: v('CRON_SECRET'),
    google: group(['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], () => ({ clientId: v('GOOGLE_CLIENT_ID'), clientSecret: v('GOOGLE_CLIENT_SECRET') })),
    apple,
    smtp: group(['SMTP_URL', 'MAIL_FROM'], () => ({ url: v('SMTP_URL'), from: v('MAIL_FROM') })),
    cloudflare: group(['CF_ACCOUNT_ID', 'CF_API_TOKEN', 'CF_WORKER_NAME'], () => ({ accountId: v('CF_ACCOUNT_ID'), apiToken: v('CF_API_TOKEN'), workerName: v('CF_WORKER_NAME') })),
    sentryDsn: group(['SENTRY_DSN'], () => v('SENTRY_DSN')),
    vapid: group(['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'], () => ({ publicKey: v('VAPID_PUBLIC_KEY'), privateKey: v('VAPID_PRIVATE_KEY') })),
    expoAccessToken: group(['EXPO_ACCESS_TOKEN'], () => v('EXPO_ACCESS_TOKEN')),
    digestDailyMax: Number(digestMax),
  }
}

let cached: ServerEnv | undefined
export function serverEnv(): ServerEnv {
  return (cached ??= parseServerEnv(process.env))
}
