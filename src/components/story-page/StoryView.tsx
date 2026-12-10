'use client'

import { ChatCircle } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import type { ChapterListItem, Paginated, ReadMode, StoryDetail } from '@/lib/api/types'
import { cn } from '@/lib/utils'
import { ChapterTab } from './ChapterTab'
import { InfoTab } from './InfoTab'
import { StoryActionBar } from './StoryActionBar'
import { StoryHeader } from './StoryHeader'
import { useFollow } from './use-follow'

export function StoryView({ story, chapters, now, children }: { story: StoryDetail; chapters: Paginated<ChapterListItem>; now: string; children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const { following, toggle, error } = useFollow(story.slug, story.viewer?.following ?? false, story.viewer !== null)

  const tab = sp.get('tab') === 'chapters' ? 'chapters' : 'info'
  const mode: ReadMode = sp.get('mode') === 'listen' && story.hasAudio && story.type === 'text' ? 'listen' : 'read'
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(sp.toString())
    if (value) next.set(key, value); else next.delete(key)
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }
  const current = (mode === 'listen' ? story.viewer?.listenChapter : story.viewer?.readChapter) ?? null

  return (
    <div className="mx-auto w-full max-w-[1120px] pb-24 md:pb-8">
      <StoryHeader story={story} mode={mode} following={following} onToggleFollow={toggle} onToggleListen={() => setParam('mode', mode === 'listen' ? null : 'listen')} />
      {error && <p role="status" className="px-4 pb-2 text-[13px] text-ac md:px-7">{error}</p>}
      <div role="tablist" aria-label="Nội dung truyện" className="flex gap-[22px] border-b border-bd px-4 md:px-7">
        {([['info', 'Thông tin'], ['chapters', 'Chương']] as const).map(([k, label]) => (
          <button
            key={k} type="button" role="tab" aria-selected={tab === k}
            onClick={() => setParam('tab', k === 'info' ? null : k)}
            className={cn('-mb-px min-h-11 border-b-2 text-[15px] focus-visible:outline-2 focus-visible:outline-ac', tab === k ? 'border-ac font-semibold text-ac' : 'border-transparent text-mu')}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === 'info'
          ? <InfoTab story={story} />
          : <ChapterTab slug={story.slug} initial={chapters} latest={story.latestChapters} mode={mode} current={current} now={now} />}
      </div>
      <Link href={`/truyen/${story.slug}/binh-luan`} className="mx-4 mt-4 mb-2 inline-flex min-h-11 items-center gap-2 rounded font-semibold hover:text-ac focus-visible:outline-2 focus-visible:outline-ac md:mx-7">
        <ChatCircle size={18} aria-hidden /> Bình luận <span className="font-normal text-mu">({story.commentCount})</span>
      </Link>
      {children}
      <StoryActionBar story={story} mode={mode} following={following} onToggle={toggle} />
    </div>
  )
}
