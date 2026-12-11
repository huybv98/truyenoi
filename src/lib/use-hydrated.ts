'use client'

import { useSyncExternalStore } from 'react'

// False on the server and during hydration, true afterwards, without a setState-in-effect render.
export function useHydrated(): boolean {
  return useSyncExternalStore(() => () => {}, () => true, () => false)
}
