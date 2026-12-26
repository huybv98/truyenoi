import Link from 'next/link'
import type { StorySummary } from '@truyenoi/api/types'
import { Cover } from './Cover'

export function StoryGridItem({ story, audio = false }: { story: StorySummary; audio?: boolean }) {
  return (
    <Link href={audio ? `/truyen/${story.slug}?mode=listen` : `/truyen/${story.slug}`} className="group block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac">
      <Cover src={story.coverUrl} adult={story.adult} />
      <div className="mt-2 line-clamp-2 min-h-[2.6em] text-body leading-snug font-bold">{story.title}</div>
      <div className="mt-0.5 truncate text-xs text-mu">
        {story.chapterCount} chương{story.genres[0] && ` · ${story.genres[0].name}`}
      </div>
    </Link>
  )
}
