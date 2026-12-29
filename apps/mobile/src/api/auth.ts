import { expoClient } from '@better-auth/expo/client'
import { authErrorText } from '@truyenoi/api/auth-errors'
import type { AuthProviders } from '@truyenoi/api/types'
import { createAuthClient } from 'better-auth/client'
import * as SecureStore from 'expo-secure-store'
import { createQueryClient } from './queries'
import { kv } from './storage'
import { API_URL } from './url'

/** How long a server that does not answer may keep someone waiting. The phone itself sets no limit. */
export const TIMEOUT = 15_000

// SecureStore work runs in order: a cookie still being written when its session ends is deleted after that, not before.
// A write that fails is not reported: the session then lasts until the app closes.
let disk: Promise<unknown> = Promise.resolve()
function onDisk<T>(work: () => Promise<T>): Promise<T | null> {
  const done = disk.then(work).catch(() => null)
  disk = done
  return done
}

/**
 * The cookie of one session, as storage for the auth client: in memory, with a copy in SecureStore until the session ends.
 * The auth client writes every Set-Cookie it receives, however late; once closed, a jar keeps that to itself.
 */
function openJar() {
  const rows = new Map<string, string>()
  let open = true
  const jar = {
    getItem: (key: string) => rows.get(key) ?? null,
    async getItemAsync(key: string) {
      if (!rows.has(key)) {
        const saved = await onDisk(async () => (open ? SecureStore.getItemAsync(key) : null))
        if (saved !== null && !rows.has(key)) rows.set(key, saved)
      }
      return jar.getItem(key)
    },
    setItem: (key: string, value: string) => void jar.setItemAsync(key, value),
    async setItemAsync(key: string, value: string) {
      rows.set(key, value)
      await onDisk(async () => { if (open) await SecureStore.setItemAsync(key, value) })
    },
  }
  const close = () => {
    open = false
    return onDisk(() => Promise.all([...rows.keys()].map((key) => SecureStore.deleteItemAsync(key))))
  }
  return { jar, close, used: () => rows.size > 0 }
}

let opened = 0
/** Everything that belongs to one signed-in person. Ending the session replaces all of it at once. */
function openSession() {
  const { jar, close, used } = openJar()
  const client = createAuthClient({
    baseURL: API_URL,
    // Not the client's own `timeout`: that one stops at the headers, and a body can stall too.
    fetchOptions: { customFetchImpl: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(TIMEOUT) }) },
    // disableCache: the person comes from /api/v1/me, so no second copy of their data goes to SecureStore.
    plugins: [expoClient({ scheme: 'truyenoi', storagePrefix: 'truyenoi', storage: jar, disableCache: true })],
  })
  return { id: ++opened, client, close, used, queries: createQueryClient() }
}
export type AuthSession = ReturnType<typeof openSession>

let current = openSession()
/** Compare with this after every wait: another session means the answer belongs to someone who has left. */
export const currentSession = (): AuthSession => current

const listeners = new Set<() => void>()
/** Runs when a session ends, by sign-out or by a 401, before anyone else can sign in. Stop players and drop unsent work here. */
export function onSignOut(cb: () => void): () => void {
  listeners.add(cb)
  return () => void listeners.delete(cb)
}

function replaceSession(): AuthSession {
  const { close, queries } = current
  current = openSession()
  void close()
  // Without its options a waiting change is not sent again, and its callbacks do not run. A mounted useMutation would put
  // them back at its next render; SessionProvider unmounts it first.
  for (const mutation of queries.getMutationCache().getAll()) mutation.setOptions({})
  queries.clear()
  return current
}

/** Ends `session` on this phone. Does nothing when it has ended already, or when nobody was signed in. Never throws. */
export function endSession(session: AuthSession): void {
  if (session !== current || !session.used()) return
  replaceSession()
  kv.remove(RENEWED_KEY)
  for (const cb of [...listeners]) {
    try { cb() } catch (e) { console.error(e) }
  }
}

/** Leaves at once, also without a network. The server is told in the background; if that fails its session ends by itself. */
export async function signOut(): Promise<void> {
  const session = current
  if (!session.used()) return
  endSession(session)
  session.client.signOut().catch(() => {})
  await disk
}

type Problem = Parameters<typeof authErrorText>[0]
type Result = Promise<{ error: Problem | null }>
/** null when it worked. The auth client rejects only when the server cannot be reached; everything else is an `error`. */
async function errorText(result: Result, text: (error: Problem) => string = authErrorText): Promise<string | null> {
  try {
    const { error } = await result
    return error && text(error)
  } catch { return 'Không kết nối được máy chủ' }
}

// Each try gets a session of its own, so the late answer of an abandoned one cannot replace the cookie of the next.
export const signIn = (email: string, password: string): Promise<string | null> =>
  errorText(replaceSession().client.signIn.email({ email, password }))
export const signUp = (name: string, email: string, password: string): Promise<string | null> =>
  errorText(replaceSession().client.signUp.email({ name, email, password }))

export type Provider = keyof AuthProviders
/** What the phone got from Google or Apple. Apple's comes with the nonce it was asked with, and once with the name. */
export type IdToken = { token: string; nonce?: string; user?: { name: { firstName: string } } }
export const notSignedIn = (provider: Provider): string => `Không đăng nhập được với ${provider === 'apple' ? 'Apple' : 'Google'}. Thử lại, hoặc dùng email và mật khẩu.`
export const signInWith = (provider: Provider, idToken: IdToken): Promise<string | null> =>
  errorText(replaceSession().client.signIn.social({ provider, idToken }), (error) => {
    // The two texts that are ours. Of the other codes some mean something else in `authErrorText`; what has no code is of no provider.
    if (error.code === 'ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL' && error.message) return error.message
    if (error.code === 'ACCOUNT_BANNED') return authErrorText(error)
    return error.code ? notSignedIn(provider) : authErrorText(error)
  })
/** The mailed link opens the web page. Without redirectTo the link's callback is empty and the token fails. */
export const requestPasswordReset = (email: string): Promise<string | null> =>
  errorText(current.client.requestPasswordReset({ email, redirectTo: '/dat-lai-mat-khau' }))

export const RENEWED_KEY = 'truyen-session-renewed'
const HOUR = 3600_000

/** /api/v1 never extends a session, only this call does: without it a daily reader is signed out after 7 days. */
export async function renewSession(): Promise<void> {
  const session = current
  if (!(await session.client.getCookie())) return
  const now = Date.now()
  // Math.abs: a clock that was ahead must not stop renewals until it catches up.
  if (Math.abs(now - Number(kv.get(RENEWED_KEY))) < HOUR) return
  kv.set(RENEWED_KEY, String(now))
  try {
    const { data, error } = await session.client.getSession()
    if (error) kv.remove(RENEWED_KEY)
    else if (!data) endSession(session)
  } catch { kv.remove(RENEWED_KEY) }
}
