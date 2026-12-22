'use client'

import type { ReactNode } from 'react'
import { ListenSessionProvider } from './ListenSession'
import { MiniPlayer } from './MiniPlayer'
import { MediaSessionControls } from './useMediaSession'

// One player for the whole app (spec 2026-12-20-trinh-phat-nho): it sits in the root layout, which never remounts,
// so audio keeps playing across every client-side navigation.
export function GlobalListen({ children }: { children: ReactNode }) {
  return <ListenSessionProvider>{children}<MiniPlayer /><MediaSessionControls /></ListenSessionProvider>
}
