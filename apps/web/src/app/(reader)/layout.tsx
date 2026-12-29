import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { PushSync } from '@/components/shell/PushSync'
import { isMockMode } from '@/server/repo'
import { getViewer } from '@/server/session'

// Full-screen reader: no site header, footer or bottom nav.
export default async function ReaderLayout({ children }: { children: ReactNode }) {
  // Same session check as the (site) layout: the proxy only saw a cookie.
  const viewer = await getViewer()
  if (!viewer) redirect('/dang-nhap')
  return (
    <main className="h-dvh">
      {!isMockMode() && <PushSync userId={viewer.id} />}
      {children}
    </main>
  )
}
