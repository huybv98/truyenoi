import type { ReactNode } from 'react'

// Login wall: these are the only screens a guest can open, so there is no site header, menu or footer leading elsewhere.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 flex-col justify-center">{children}</div>
}
