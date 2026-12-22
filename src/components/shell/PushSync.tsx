'use client'

import { useEffect } from 'react'
import { syncPush } from '@/lib/push-client'

// Keeps push on across sign-ins on this browser, and off for anyone else who signs in here.
export function PushSync({ userId }: { userId: string }) {
  useEffect(() => { void syncPush(userId) }, [userId])
  return null
}
