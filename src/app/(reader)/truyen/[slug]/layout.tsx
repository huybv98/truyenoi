import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { AdultGate } from '@/components/story/AdultGate'
import { storyGate } from '@/server/services/stories'
import { getViewer } from '@/server/session'

// The 18+ gate for the reader and the listen screens (spec 2026-12-13-pwa-18); the pages below still 404 on a bad chapter.
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const gate = await storyGate(slug, (await getViewer())?.showAdult ?? false)
  if (!gate) notFound()
  return gate === 'adult' ? <AdultGate /> : children
}
