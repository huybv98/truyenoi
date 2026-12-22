import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { AdultGate } from '@/components/story/AdultGate'
import { storyGate } from '@/server/services/stories'
import { getViewer } from '@/server/session'

// The existence check lives above loading.tsx: once a loading shell is streamed the status is already 200, so a notFound() inside the page could no longer return 404.
// The 18+ gate covers the story page, its comments and its reviews.
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const gate = await storyGate(slug, (await getViewer())?.showAdult ?? false)
  if (!gate) notFound()
  return gate === 'adult' ? <AdultGate /> : children
}
