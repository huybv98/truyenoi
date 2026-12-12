import type { ReactNode } from 'react'
import { SessionRefresh } from '@/components/shell/SessionRefresh'
import { SiteChrome } from '@/components/shell/SiteChrome'
import { isMockMode } from '@/server/repo'
import { listGenres } from '@/server/services/stories'
import { getViewer } from '@/server/session'

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [viewer, genres] = await Promise.all([getViewer(), listGenres()])
  return (
    <SiteChrome viewer={viewer} genres={genres}>
      {!isMockMode() && viewer && <SessionRefresh />}
      {children}
    </SiteChrome>
  )
}
