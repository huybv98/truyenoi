import { sign } from 'node:crypto'
import { z } from 'zod'
import { serverEnv } from '@/server/env'

const APPLE = 'https://appleid.apple.com'
const TIMEOUT_MS = 5_000 // for both requests together: the person is waiting for their deletion

const Tokens = z.object({ refresh_token: z.string().min(1) })
// Only Apple's fixed codes: anything else in an error answer could repeat what was sent.
const Refusal = z.object({ error: z.enum(['invalid_request', 'invalid_client', 'invalid_grant', 'unauthorized_client', 'unsupported_grant_type', 'invalid_scope']) })

const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')

/** The JWT Apple takes as client_secret. clientId: the app's bundle ID, or a Services ID for a code from the web. */
export function appleClientSecret(clientId: string, now: Date): string {
  const { apple } = serverEnv()
  if (!apple) throw new Error('Apple keys are not set')
  const iat = Math.floor(now.getTime() / 1000)
  const body = `${part({ alg: 'ES256', kid: apple.keyId })}.${part({ iss: apple.teamId, iat, exp: iat + 300, aud: APPLE, sub: clientId })}`
  return `${body}.${sign('sha256', Buffer.from(body), { key: apple.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
}

/**
 * Ends the link between a person and the app at Apple, from a code the app has just asked Apple for (it lives 5 minutes).
 * Never throws: false, and a log line without any value, when Apple was not reached or refused.
 */
export async function revokeApple(authorizationCode: string): Promise<boolean> {
  let step = 'setup'
  let status: number | undefined
  try {
    const clientId = serverEnv().apple?.bundleId ?? ''
    const client = { client_id: clientId, client_secret: appleClientSecret(clientId, new Date()) }
    const signal = AbortSignal.timeout(TIMEOUT_MS)
    const post = async (path: string, form: Record<string, string>) => {
      step = path
      status = undefined
      const res = await fetch(`${APPLE}/auth/${path}`, { method: 'POST', body: new URLSearchParams({ ...client, ...form }), signal })
      status = res.status
      return res
    }
    let res = await post('token', { grant_type: 'authorization_code', code: authorizationCode })
    if (res.ok) {
      const { refresh_token } = Tokens.parse(await res.json())
      res = await post('revoke', { token: refresh_token, token_type_hint: 'refresh_token' })
      if (res.ok) return true
    }
    console.error('apple revoke failed', step, status, Refusal.safeParse(await res.json()).data?.error)
  } catch (e) {
    console.error('apple revoke failed', step, status, e instanceof Error ? e.name : typeof e)
  }
  return false
}
