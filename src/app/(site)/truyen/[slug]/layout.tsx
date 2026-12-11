import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { storyExists } from '@/server/services/stories'

// The existence check lives above loading.tsx: once a loading shell is streamed the status is already 200, so a notFound() inside the page could no longer return 404.
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!(await storyExists(slug))) notFound()
  return children
}
