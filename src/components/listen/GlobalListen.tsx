'use client'

import type { ReactNode } from 'react'
import { ListenSessionProvider } from './ListenSession'

// One player for the whole app (spec 2026-12-20-trinh-phat-nho): it sits in the root layout, which never remounts,
// so audio keeps playing across every client-side navigation.
export function GlobalListen({ children }: { children: ReactNode }) {
  return <ListenSessionProvider>{children}</ListenSessionProvider>
}
