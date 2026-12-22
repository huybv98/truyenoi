import { createAuthClient } from 'better-auth/client'

// Browser calls go through /api/auth, which keeps Better Auth's own rate limits and sets the session cookie.
// Offline, fetch throws and the SDK call rejects: AuthForm's action would hit the error boundary (typed input lost)
// and the other forms would keep their button disabled. As a 503 it comes back as { error } like any server error.
const fetchOrOffline: typeof fetch = (input, init) => fetch(input, init).catch(() => new Response(null, { status: 503, statusText: 'Offline' }))
export const authClient = createAuthClient({ fetchOptions: { customFetchImpl: fetchOrOffline } })

// A full load after signing in or out, so every Server Component reads the new session.
export const goTo = (url: string): void => window.location.assign(url)
