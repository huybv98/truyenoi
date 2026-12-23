'use client'

import { Headphones, Heart } from '@phosphor-icons/react/dist/ssr'
import type { ReadMode, StoryDetail } from '@truyenoi/api/types'
import { Cover } from '@/components/story/Cover'
import { cn } from '@/lib/utils'
import { FollowButton } from './FollowButton'
import { PrimaryLink } from './StoryActionBar'

const btn2 = 'inline-flex min-h-12 items-center justify-center gap-1.5 rounded-lg border px-5 font-bold transition-transform duration-150 ease-spring active:scale-97 motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-ac'

export function StoryHeader({ story, mode, guestRead, following, onToggleFollow, onToggleListen, loginNext }: {
  story: StoryDetail; mode: ReadMode; guestRead: number | null; following: boolean; onToggleFollow: () => void; onToggleListen: () => void; loginNext: string
}) {
  const canListen = story.hasAudio && story.type === 'text'
  const listen = mode === 'listen' && canListen
  return (
    <div className="grid grid-cols-[96px_1fr] items-center gap-4 py-4 md:grid-cols-[150px_1fr] md:gap-6 md:py-6">
      <Cover src={story.coverUrl} alt={story.title} adult={story.adult} />
      <div className="flex min-w-0 flex-col justify-center gap-3.5">
        <h1 className="text-xl leading-tight font-extrabold tracking-tight text-balance md:text-3xl">{story.title}</h1>
        <div className="hidden gap-2 md:flex">
          <PrimaryLink mode={mode} story={story} guestRead={guestRead} />
          <FollowButton loggedIn={story.viewer !== null} loginNext={loginNext} onToggle={onToggleFollow} following={following} className={cn(btn2, 'border-transparent bg-acs text-ac')}>
            <Heart size={16} weight={following ? 'fill' : 'regular'} aria-hidden /> {following ? 'Đang theo dõi' : 'Theo dõi'}
          </FollowButton>
          {canListen && (
            <button
              type="button" aria-label="Chế độ nghe" aria-pressed={listen} onClick={onToggleListen}
              title={listen ? 'Tắt chế độ nghe' : 'Chuyển sang chế độ nghe'}
              className={cn(btn2, 'px-3.5', listen ? 'border-transparent bg-acs text-ac' : 'border-line bg-sf shadow-1')}
            >
              <Headphones size={16} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
