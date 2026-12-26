import type { StorySummary } from '@truyenoi/api/types'
import { StoryCard } from './StoryCard'

export function StoryGridItem({ story, audio = false }: { story: StorySummary; audio?: boolean }) {
  const genre = story.genres[0]
  return <StoryCard story={story} href={audio ? `/truyen/${story.slug}?mode=listen` : `/truyen/${story.slug}`} audioIcon={false} meta={`${story.chapterCount} chương${genre ? ` · ${genre.name}` : ''}`} />
}
