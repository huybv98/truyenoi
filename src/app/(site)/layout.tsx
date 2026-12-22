import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { PushSync } from '@/components/shell/PushSync'
import { SessionRefresh } from '@/components/shell/SessionRefresh'
import { SiteChrome } from '@/components/shell/SiteChrome'
import { contactEmail } from '@/lib/info-pages'
import { isMockMode } from '@/server/repo'
import { unreadCount } from '@/server/services/notifications'
import { listGenres } from '@/server/services/stories'
import { getViewer } from '@/server/session'

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [viewer, genres] = await Promise.all([getViewer(), listGenres()])
  // The proxy only saw a cookie; a revoked or expired session lands here. The layout has no pathname, so no ?next.
  if (!viewer) redirect('/dang-nhap')
  // Counted on each layout render only (no polling): a load, a refresh, or coming back from the reader.
  const unread = await unreadCount(viewer.id)
  return (
    <SiteChrome viewer={viewer} genres={genres} unread={unread} contactEmail={contactEmail()}>
      {!isMockMode() && <><SessionRefresh /><PushSync userId={viewer.id} /></>}
      {children}
    </SiteChrome>
  )
}
