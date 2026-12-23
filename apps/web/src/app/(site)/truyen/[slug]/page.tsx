import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SectionHeader } from '@/components/story/SectionHeader'
import { Rail } from '@/components/story/Rail'
import { StoryCard } from '@/components/story/StoryCard'
import { StoryView } from '@/components/story-page/StoryView'
import { listChapters } from '@/server/services/chapters'
import { listReviews } from '@/server/services/reviews'
import { getRelated, getStory, storyOpenToViewer } from '@/server/services/stories'
import { getViewer } from '@/server/session'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  if (!(await storyOpenToViewer(slug))) return {}
  const story = await getStory(slug, null)
  if (!story) return {}
  return {
    title: `${story.title} · Truyện Ơi`,
    description: story.summary,
    alternates: { canonical: `/truyen/${slug}` },
  }
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const viewer = await getViewer()
  const story = await getStory(slug, viewer?.id ?? null)
  if (!story) notFound()
  // One more than the block shows, in case the viewer's own review is among the newest and is shown separately.
  const [chapters, related, reviews] = await Promise.all([listChapters(slug, { pageSize: 50 }), getRelated(slug, viewer?.showAdult ?? false), listReviews(slug, { pageSize: 4, viewerId: viewer?.id ?? null })])
  if (!chapters) notFound()

  return (
    <StoryView story={story} chapters={chapters} reviews={reviews?.items ?? []} reviewTotal={reviews?.total} now={new Date().toISOString()}>
      {related.length > 0 && (
        <section>
          <SectionHeader title="Cùng tác giả, cùng thể loại" />
          <Rail>
            {related.map((s) => (
              <StoryCard
                key={s.id} story={s} href={`/truyen/${s.slug}`}
                meta={s.author.id === story.author.id ? 'Cùng tác giả' : `${s.chapterCount} chương · ${s.genres[0]?.name ?? ''}`}
              />
            ))}
          </Rail>
        </section>
      )}
    </StoryView>
  )
}
