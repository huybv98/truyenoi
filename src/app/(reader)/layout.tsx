import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { getViewer } from '@/server/session'

// Full-screen reader: no site header, footer or bottom nav.
export default async function ReaderLayout({ children }: { children: ReactNode }) {
  // Same session check as the (site) layout: the proxy only saw a cookie.
  if (!(await getViewer())) redirect('/dang-nhap')
  return <main className="h-dvh">{children}</main>
}
