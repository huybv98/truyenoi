import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ReviewList } from '@/components/reviews/ReviewList'
import { listReviews } from '@/server/services/reviews'
import { getStory, storyOpenToViewer } from '@/server/services/stories'
import { getViewer } from '@/server/session'

// Thin page that repeats the story page's reviews, so keep it out of the index like the comments page.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  if (!(await storyOpenToViewer(slug))) return {}
  const story = await getStory(slug, null)
  if (!story) return {}
  return { title: `Đánh giá ${story.title} · Truyện Ơi`, robots: { index: false } }
}

export default async function ReviewsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const viewer = await getViewer()
  const [story, initial] = await Promise.all([getStory(slug, null), listReviews(slug, { viewerId: viewer?.id ?? null })])
  if (!story || !initial) notFound()
  return <ReviewList slug={slug} title={story.title} rating={story.rating} total={initial.total} initial={initial} viewerId={viewer?.id ?? null} now={new Date().toISOString()} />
}
