import type { StorySummary } from '@truyenoi/api/types'
import { StoryCard } from './StoryCard'

export function StoryGridItem({ story }: { story: StorySummary }) {
  const genre = story.genres[0]
  return <StoryCard story={story} href={`/truyen/${story.slug}`} audioIcon={false} meta={`${story.chapterCount} chương${genre ? ` · ${genre.name}` : ''}`} />
}
