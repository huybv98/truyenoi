'use client'

import { Headphones, Heart } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { ReadMode, StoryDetail } from '@truyenoi/api/types'
import { cn } from '@/lib/utils'
import { FollowButton } from './FollowButton'

// Mode only matters for text stories that have audio; everything else is plain reading.
// guestRead is the on-device reading position of a guest; only reading has one.
export const isListen = (mode: ReadMode, story: StoryDetail): boolean => mode === 'listen' && story.hasAudio && story.type === 'text'

export function primaryAction(mode: ReadMode, story: StoryDetail, guestRead: number | null = null): { label: string; href: string } {
  const listen = isListen(mode, story)
  const n = (listen ? story.viewer?.listenChapter : (story.viewer?.readChapter ?? guestRead)) ?? null
  const verb = listen ? 'Nghe' : 'Đọc'
  return {
    label: n ? `${verb} tiếp chương ${n}` : `${verb} từ đầu`,
    // ?tiep=1: the reader opens at the saved place inside the chapter; any other way in starts at its top.
    href: `/truyen/${story.slug}/${listen ? 'nghe' : 'chuong'}/${n ?? (listen ? story.firstAudioN : null) ?? 1}${n && !listen ? '?tiep=1' : ''}`,
  }
}

export function PrimaryLink({ mode, story, guestRead, className }: { mode: ReadMode; story: StoryDetail; guestRead: number | null; className?: string }) {
  const { label, href } = primaryAction(mode, story, guestRead)
  const listen = isListen(mode, story)
  return (
    <Link
      href={href}
      className={cn('inline-flex min-h-12 items-center justify-center gap-1.5 rounded-lg bg-acb px-6 font-bold text-white shadow-btn transition-transform duration-150 ease-spring active:scale-97 motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac', className)}
    >
      {listen && <Headphones size={17} aria-hidden />}
      {label}
    </Link>
  )
}

// App only: fixed bottom bar with the icon-only follow button and the main action.
export function StoryActionBar({ story, mode, guestRead, following, onToggle, loggedIn, loginNext }: { story: StoryDetail; mode: ReadMode; guestRead: number | null; following: boolean; onToggle: () => void; loggedIn: boolean; loginNext: string }) {
  return (
    <div className="container-page fixed inset-x-0 bottom-0 z-20 flex gap-2.5 border-t border-bd bg-sf pt-2.5 pb-3 md:hidden">
      <FollowButton
        loggedIn={loggedIn} loginNext={loginNext} onToggle={onToggle} following={following}
        label={following ? 'Bỏ theo dõi' : 'Theo dõi'}
        className={cn('inline-flex size-12 flex-none items-center justify-center rounded-lg border focus-visible:outline-2 focus-visible:outline-ac', following ? 'border-transparent bg-acs text-ac' : 'border-line bg-sf text-fg shadow-1')}
      >
        <Heart size={22} weight={following ? 'fill' : 'regular'} aria-hidden />
      </FollowButton>
      <PrimaryLink mode={mode} story={story} guestRead={guestRead} className="min-h-12 flex-1" />
    </div>
  )
}
