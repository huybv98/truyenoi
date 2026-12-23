import type { ReactNode } from 'react'
import { QuickLinks } from '@/components/home/QuickLinks'
import { RecentComments } from '@/components/home/RecentComments'
import { HeroCarousel } from '@/components/story/HeroCarousel'
import { Rail } from '@/components/story/Rail'
import { SectionHeader } from '@/components/story/SectionHeader'
import { StoryCard } from '@/components/story/StoryCard'
import { Headphones } from '@phosphor-icons/react/dist/ssr'
import type { StorySummary } from '@truyenoi/api/types'
import type { Metadata } from 'next'
import { listHref } from '@truyenoi/api/story-query'
import { getHomeFeed } from '@/server/services/home'
import { listGenres } from '@/server/services/stories'
import { getViewer } from '@/server/session'

const TYPE_LABEL = { text: 'Tiểu thuyết', comic: 'Truyện tranh' } as const

function Section({ id, title, href, children }: { id: string; title: string; href?: string; children: ReactNode }) {
  // The test id wraps the content only, so a section's first link is its first story, not "Xem tất cả".
  return <section><SectionHeader title={title} href={href} /><div data-testid={`sec-${id}`}>{children}</div></section>
}

// "New" rails show a two-line summary; the audio rail opens stories in listen mode and skips the headphones icon.
function NewRail({ stories, audio = false }: { stories: StorySummary[]; audio?: boolean }) {
  return (
    <Rail>
      {stories.map((s) => (
        <StoryCard
          key={s.id}
          story={s}
          href={audio ? `/truyen/${s.slug}?mode=listen` : `/truyen/${s.slug}`}
          extra={
            // The icon sits beside the clamped summary so line-clamp cannot cut it off.
            <div className="mt-1 flex items-start gap-1 text-xs leading-snug text-mu">
              {!audio && s.hasAudio && <Headphones size={12} role="img" aria-label="Có audio" className="mt-0.5 flex-none text-ac" />}
              <span className="line-clamp-2 min-w-0">{s.summary}</span>
            </div>
          }
        />
      ))}
    </Rail>
  )
}

export const metadata: Metadata = {
  title: 'Truyện Ơi · Đọc truyện chữ, truyện tranh, nghe truyện audio',
  alternates: { canonical: '/' },
}

export default async function HomePage() {
  const viewer = await getViewer()
  const [feed, genres] = await Promise.all([getHomeFeed(viewer?.id ?? null, viewer?.showAdult ?? false), listGenres()])
  const now = new Date()

  return (
    <div className="container-page pb-8">
      {/* The brand sits in the header, so the page's own name is for screen readers only. */}
      <h1 className="sr-only">Trang chủ</h1>
      <HeroCarousel stories={feed.hero} />
      <QuickLinks genres={genres} />
      {viewer && feed.continueReading.length > 0 && (
        <Section id="reading" title="Đang đọc" href="/tu-truyen">
          <Rail>
            {feed.continueReading.map(({ story, readChapter }) => {
              const pct = Math.min(100, (readChapter / Math.max(1, story.chapterCount)) * 100)
              return (
                <StoryCard
                  key={story.id}
                  story={story}
                  audioIcon={false}
                  href={`/truyen/${story.slug}/chuong/${readChapter}?tiep=1`}
                  meta={<span className="text-ac">Đang đọc Ch.{readChapter}</span>}
                  extra={
                    <div
                      role="progressbar"
                      aria-label={`Tiến độ ${story.title}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(pct)}
                      className="mt-1.5 h-1 overflow-hidden rounded bg-sf2"
                    >
                      <b className="block h-full rounded bg-ac" style={{ width: `${pct}%` }} />
                    </div>
                  }
                />
              )
            })}
          </Rail>
        </Section>
      )}
      <Section id="picks" title="BTV đề cử" href={listHref('btv')}>
        <Rail>
          {feed.editorPicks.map((s) => (
            <StoryCard key={s.id} story={s} href={`/truyen/${s.slug}`} meta={[TYPE_LABEL[s.type], s.genres[0]?.name].filter(Boolean).join(' · ')} />
          ))}
        </Rail>
      </Section>
      <Section id="updated" title="Mới cập nhật" href={listHref('updated')}>
        <div className="grid grid-cols-3 gap-x-3 gap-y-4 md:grid-cols-6 md:gap-x-4 md:gap-y-6">
          {feed.updated.map((s) => <StoryCard key={s.id} story={s} href={`/truyen/${s.slug}`} />)}
        </div>
      </Section>
      <Section id="comments" title="Bình luận mới">
        <RecentComments comments={feed.recentComments} now={now} />
      </Section>
      <Section id="newNovels" title="Tiểu thuyết mới" href={listHref('novelNew')}><NewRail stories={feed.newNovels} /></Section>
      <Section id="newComics" title="Truyện tranh mới" href={listHref('comicNew')}><NewRail stories={feed.newComics} /></Section>
      <Section id="newAudio" title="Truyện audio mới" href={listHref('audioNew')}><NewRail stories={feed.newAudio} audio /></Section>
    </div>
  )
}
