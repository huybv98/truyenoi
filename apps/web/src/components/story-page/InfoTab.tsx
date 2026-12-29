import { Book, Eye, Star } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ReportStory } from '@/components/common/ReportButton'
import { buttonVariants } from '@/components/ui/button'
import { ReviewSection } from '@/components/reviews/ReviewSection'
import type { Review, StoryDetail } from '@truyenoi/api/types'
import { formatCount } from '@truyenoi/api/format'
import { genreTone } from '@truyenoi/api/genre-tone'
import { GENRE_TONE_CLASS } from '@/lib/genre-tone-class'
import { cn } from '@/lib/utils'
import { CopyrightClaimDialog } from './CopyrightClaimDialog'
import { ReadMore } from './ReadMore'

function Stat({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-2xl border border-line bg-sf px-2 py-3 text-center shadow-3 md:flex-row md:gap-3 md:px-[18px] md:py-3.5 md:text-left">
      <i className="inline-flex size-[34px] flex-none items-center justify-center rounded-lg bg-acs text-ac not-italic">{icon}</i>
      <span><b className="block text-lg leading-tight tabular-nums">{value}</b><span className="text-xs text-mu">{label}</span></span>
    </div>
  )
}

const link = 'rounded font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac'

export function InfoTab({ story, reviews, reviewTotal, now }: { story: StoryDetail; reviews: Review[]; reviewTotal?: number; now: string }) {
  return (
    <div className="pt-4">
      <div className="flex gap-2.5 md:gap-3.5">
        <Stat icon={<Eye size={17} aria-hidden />} value={formatCount(story.views)} label="Lượt đọc" />
        <Stat icon={<Star size={17} aria-hidden />} value={story.ratingCount ? story.rating.toFixed(1) : 'Chưa có'} label="Đánh giá" />
        <Stat icon={<Book size={17} aria-hidden />} value={String(story.chapterCount)} label="Chương" />
      </div>
      <div className="mt-3.5 flex items-baseline gap-3">
        <span className="w-16 flex-none text-body text-mu">Tác giả</span>
        <Link href={`/kham-pha?author=${encodeURIComponent(story.author.name)}`} className={`${link} inline-flex min-h-11 items-center md:min-h-0 md:pointer-coarse:min-h-11`}>{story.author.name}</Link>
      </div>
      <div className="flex items-baseline gap-3">
        <span className="w-16 flex-none text-body text-mu">Thể loại</span>
        <span className="flex flex-wrap gap-1.5">
          {story.genres.map((g) => (
            <Link key={g.slug} href={`/kham-pha?genres=${g.slug}`} className={cn('inline-flex min-h-11 items-center rounded-full px-2.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ac md:min-h-7 md:pointer-coarse:min-h-11', GENRE_TONE_CLASS[genreTone(g.slug)])}>{g.name}</Link>
          ))}
        </span>
      </div>
      {story.tags.length > 0 && (
        <div className="flex items-baseline gap-3">
          <span className="w-16 flex-none text-body text-mu">Tag</span>
          <span className="flex flex-wrap gap-1.5">
            {story.tags.map((t) => (
              <Link key={t.slug} href={`/kham-pha?tag=${t.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-line px-2.5 text-xs text-mu hover:text-fg focus-visible:outline-2 focus-visible:outline-ac md:min-h-7 md:pointer-coarse:min-h-11">#{t.name}</Link>
            ))}
          </span>
        </div>
      )}
      <ReadMore text={story.description} />
      <ReviewSection story={story} reviews={reviews} reviewTotal={reviewTotal} now={now} />
      <div className="mt-4 flex flex-wrap gap-x-5 border-t border-line pt-2">
        {!story.viewer?.isOwner && <ReportStory slug={story.slug} signedIn={story.viewer !== null} className={buttonVariants({ variant: 'link', size: 'sm', className: 'px-0 text-mu' })} />}
        <CopyrightClaimDialog slug={story.slug} signedIn={story.viewer !== null} />
      </div>
    </div>
  )
}
