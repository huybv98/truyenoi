'use client'

import { useEffect } from 'react'
import { authClient } from '@/lib/auth-client'

// Server Components read the session without refreshing it, since they cannot set the cookie.
// This browser call lets Better Auth extend the session and resend the cookie before its 7 days run out.
export function SessionRefresh() {
  useEffect(() => { void authClient.getSession() }, [])
  return null
}
