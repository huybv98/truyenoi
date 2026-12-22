'use client'

import { useEffect } from 'react'

// Calls send(true) (a keepalive request) when the page is being left: pagehide, or the tab turning hidden.
// iOS Safari often skips pagehide on tab switches, which is why visibilitychange is listened to as well.
export function useFlushOnLeave(send: (keepalive: boolean) => void) {
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') send(true) }
    const leave = () => send(true)
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [send])
}
