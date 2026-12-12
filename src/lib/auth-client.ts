import { createAuthClient } from 'better-auth/client'

// Browser calls go through /api/auth, which keeps Better Auth's own rate limits and sets the session cookie.
export const authClient = createAuthClient()

// A full load after signing in or out, so every Server Component reads the new session.
export const goTo = (url: string): void => window.location.assign(url)
