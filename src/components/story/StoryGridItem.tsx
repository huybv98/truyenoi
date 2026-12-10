import Link from 'next/link'
import type { StorySummary } from '@/lib/api/types'
import { Cover } from './Cover'

export function StoryGridItem({ story }: { story: StorySummary }) {
  return (
    <Link href={`/truyen/${story.slug}`} className="group block min-w-0 rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac">
      <Cover src={story.coverUrl} />
      <div className="mt-1.5 line-clamp-2 min-h-[2.6em] text-[13px] leading-snug font-semibold">{story.title}</div>
      <div className="mt-0.5 truncate text-[11.5px] text-mu">
        {story.chapterCount} chương{story.genres[0] && ` · ${story.genres[0].name}`}
      </div>
    </Link>
  )
}
