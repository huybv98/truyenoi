import type { ReactNode } from 'react'
import { ListenSessionProvider } from '@/components/listen/ListenSession'

// Sits above [n], so Next does not remount it when the chapter segment changes: the audio element,
// rate and sleep timer live as long as the user stays on the listen screens.
export default function ListenLayout({ children }: { children: ReactNode }) {
  return <ListenSessionProvider>{children}</ListenSessionProvider>
}
