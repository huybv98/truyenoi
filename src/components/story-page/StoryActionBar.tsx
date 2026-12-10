'use client'

import { Headphones, Heart } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { ReadMode, StoryDetail } from '@/lib/api/types'
import { cn } from '@/lib/utils'

// Mode only matters for text stories that have audio; everything else is plain reading.
export function primaryAction(mode: ReadMode, story: StoryDetail): { label: string; href: string } {
  const listen = mode === 'listen' && story.hasAudio && story.type === 'text'
  const n = (listen ? story.viewer?.listenChapter : story.viewer?.readChapter) ?? null
  const verb = listen ? 'Nghe' : 'Đọc'
  return {
    label: n ? `${verb} tiếp chương ${n}` : `${verb} từ đầu`,
    href: `/truyen/${story.slug}/${listen ? 'nghe' : 'chuong'}/${n ?? 1}`,
  }
}

export function PrimaryLink({ mode, story, className }: { mode: ReadMode; story: StoryDetail; className?: string }) {
  const { label, href } = primaryAction(mode, story)
  const listen = href.includes('/nghe/')
  return (
    <Link
      href={href}
      className={cn('inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] bg-acb px-5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac', className)}
    >
      {listen && <Headphones size={17} aria-hidden />}
      {label}
    </Link>
  )
}

// App only: fixed bottom bar with the icon-only follow button and the main action.
export function StoryActionBar({ story, mode, following, onToggle }: { story: StoryDetail; mode: ReadMode; following: boolean; onToggle: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2.5 border-t border-bd bg-bg px-4 pt-2.5 pb-3 md:hidden">
      <button
        type="button"
        aria-label={following ? 'Bỏ theo dõi' : 'Theo dõi'}
        aria-pressed={following}
        onClick={onToggle}
        className={cn('inline-flex size-12 flex-none items-center justify-center rounded-[10px] border focus-visible:outline-2 focus-visible:outline-ac', following ? 'border-ac bg-acs text-ac' : 'border-bd text-fg')}
      >
        <Heart size={22} weight={following ? 'fill' : 'regular'} aria-hidden />
      </button>
      <PrimaryLink mode={mode} story={story} className="min-h-12 flex-1" />
    </div>
  )
}
