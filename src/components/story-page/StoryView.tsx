'use client'

import { ChatCircle } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import type { ChapterListItem, Paginated, ReadMode, StoryDetail } from '@/lib/api/types'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { ChapterTab } from './ChapterTab'
import { InfoTab } from './InfoTab'
import { StoryActionBar } from './StoryActionBar'
import { StoryHeader } from './StoryHeader'
import { useFollow } from './use-follow'
import { useGuestRead } from './use-guest-read'

export function StoryView({ story, chapters, now, children }: { story: StoryDetail; chapters: Paginated<ChapterListItem>; now: string; children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const { following, toggle, error, loginNext } = useFollow(story.slug, story.viewer?.following ?? false, story.viewer !== null)

  const tab = sp.get('tab') === 'chapters' ? 'chapters' : 'info'
  const mode: ReadMode = sp.get('mode') === 'listen' && story.hasAudio && story.type === 'text' ? 'listen' : 'read'
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(sp.toString())
    if (value) next.set(key, value); else next.delete(key)
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }
  const guestRead = useGuestRead(story.slug, story.viewer === null, story.chapterCount)
  const current = (mode === 'listen' ? story.viewer?.listenChapter : (story.viewer?.readChapter ?? guestRead)) ?? null

  return (
    <div className="mx-auto w-full max-w-[1120px] pb-24 md:pb-8">
      <StoryHeader loginNext={loginNext} story={story} mode={mode} guestRead={guestRead} following={following} onToggleFollow={toggle} onToggleListen={() => setParam('mode', mode === 'listen' ? null : 'listen')} />
      {error && <p role="status" className="px-4 pb-2 text-[13px] text-ac md:px-7">{error}</p>}
      <Tabs value={tab} onValueChange={(k) => setParam('tab', k === 'info' ? null : k)} className="gap-0">
        <TabsList variant="line" aria-label="Nội dung truyện" className="h-auto w-full justify-start gap-[22px] rounded-none border-b border-bd bg-transparent p-0 px-4 md:px-7">
          {([['info', 'Thông tin'], ['chapters', 'Chương']] as const).map(([k, label]) => (
            <TabsTrigger
              key={k} value={k}
              // The shadcn trigger sets dark:/focus-visible: colours that twMerge keeps next to ours (a different variant), so repeat each for dark and focus.
              className={cn('-mb-px h-auto min-h-11 flex-none rounded-none border-0 border-b-2 bg-transparent px-0 py-0 text-[15px] shadow-none after:hidden focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-ac', tab === k ? 'border-ac font-semibold text-ac focus-visible:border-ac dark:text-ac' : 'border-transparent text-mu focus-visible:border-transparent dark:text-mu dark:hover:text-fg')}
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="info" className="text-base"><InfoTab story={story} /></TabsContent>
        <TabsContent value="chapters" className="text-base">
          <ChapterTab slug={story.slug} initial={chapters} latest={story.latestChapters} mode={mode} current={current} now={now} />
        </TabsContent>
      </Tabs>
      <Link href={`/truyen/${story.slug}/binh-luan`} className="mx-4 mt-4 mb-2 inline-flex min-h-11 items-center gap-2 rounded font-semibold hover:text-ac focus-visible:outline-2 focus-visible:outline-ac md:mx-7">
        <ChatCircle size={18} aria-hidden /> Bình luận <span className="font-normal text-mu">({story.commentCount})</span>
      </Link>
      {children}
      <StoryActionBar loggedIn={story.viewer !== null} loginNext={loginNext} story={story} mode={mode} guestRead={guestRead} following={following} onToggle={toggle} />
    </div>
  )
}
