import type { ReactNode } from 'react'

// Full-screen reader: no site header, footer or bottom nav.
export default function ReaderLayout({ children }: { children: ReactNode }) {
  return <main className="h-dvh">{children}</main>
}
