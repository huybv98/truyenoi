import { Headphones } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { ReactNode } from 'react'
import type { StorySummary } from '@/lib/api/types'
import { Cover } from './Cover'

// `audioIcon` is off on the "Đang đọc" cards, which show only cover, title, progress text and bar.
export function StoryCard({ story, href, meta, extra, audioIcon = true }: { story: StorySummary; href: string; meta?: ReactNode; extra?: ReactNode; audioIcon?: boolean }) {
  return (
    <div className="group min-w-0">
      <Link href={href} className="block rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac">
        <Cover src={story.coverUrl} />
        <div className="mt-1.5 line-clamp-2 min-h-[2.6em] text-[13px] leading-snug font-semibold">{story.title}</div>
        {meta && (
          <div className="mt-0.5 truncate text-[11.5px] text-mu">
            {audioIcon && story.hasAudio && <Headphones size={12} role="img" aria-label="Có audio" className="mr-1 inline align-[-2px] text-ac" />}
            {meta}
          </div>
        )}
      </Link>
      {extra}
    </div>
  )
}
