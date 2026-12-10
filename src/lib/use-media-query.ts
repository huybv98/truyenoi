'use client'

import { useSyncExternalStore } from 'react'

// Server snapshot is false so SSR renders the app layout; the client corrects it after hydration.
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
