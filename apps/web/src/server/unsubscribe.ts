import { createHmac, timingSafeEqual } from 'node:crypto'
import { serverEnv } from '@/server/env'

const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest()

// Signs the link in digest emails, which must work without signing in. A key of its own, so the signature is useless elsewhere.
// It never expires on purpose: an unsubscribe link in an old email has to keep working, and all it can do is turn email off.
const sign = (userId: string) => hmac(hmac(serverEnv().betterAuthSecret, 'email-unsubscribe'), userId)

export const unsubscribeToken = (userId: string): string => sign(userId).toString('base64url')

export function isUnsubscribeToken(userId: string, token: string): boolean {
  const given = Buffer.from(token)
  const real = Buffer.from(unsubscribeToken(userId))
  return given.length === real.length && timingSafeEqual(given, real)
}
