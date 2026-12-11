import { Book, Eye, Star } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { ReactNode } from 'react'
import type { StoryDetail } from '@/lib/api/types'
import { formatCount } from '@/lib/format'
import { ReadMore } from './ReadMore'

function Stat({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-xl bg-sf px-2 py-3 text-center md:flex-row md:gap-3 md:px-[18px] md:py-3.5 md:text-left">
      <i className="inline-flex size-[34px] flex-none items-center justify-center rounded-[10px] bg-acs text-ac not-italic">{icon}</i>
      <span><b className="block text-[17px] leading-tight tabular-nums">{value}</b><span className="text-xs text-mu">{label}</span></span>
    </div>
  )
}

const link = 'rounded font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac'

export function InfoTab({ story }: { story: StoryDetail }) {
  return (
    <div className="px-4 pt-4 md:px-7">
      <div className="flex gap-2.5 md:gap-3.5">
        <Stat icon={<Eye size={17} aria-hidden />} value={formatCount(story.views)} label="Lượt đọc" />
        <Stat icon={<Star size={17} aria-hidden />} value={String(story.rating)} label="Đánh giá" />
        <Stat icon={<Book size={17} aria-hidden />} value={String(story.chapterCount)} label="Chương" />
      </div>
      <div className="mt-3.5 flex items-baseline gap-3">
        <span className="w-16 flex-none text-[13px] text-mu">Tác giả</span>
        <Link href={`/kham-pha?author=${encodeURIComponent(story.author.name)}`} className={`${link} inline-flex min-h-11 items-center md:min-h-0 md:pointer-coarse:min-h-11`}>{story.author.name}</Link>
      </div>
      <div className="flex items-baseline gap-3">
        <span className="w-16 flex-none text-[13px] text-mu">Thể loại</span>
        <span className="flex flex-wrap gap-1.5">
          {story.genres.map((g) => (
            <Link key={g.slug} href={`/kham-pha?genres=${g.slug}`} className="inline-flex min-h-11 items-center rounded-md bg-acs px-2 text-xs font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac md:min-h-7 md:pointer-coarse:min-h-11">{g.name}</Link>
          ))}
        </span>
      </div>
      <ReadMore text={story.description} />
    </div>
  )
}
