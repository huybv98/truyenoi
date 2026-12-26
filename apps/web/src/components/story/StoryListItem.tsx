import Link from 'next/link'
import type { Period, SortKey, StorySummary } from '@truyenoi/api/types'
import { formatCount, timeAgo } from '@truyenoi/api/format'
import { Cover } from './Cover'
import { GenreTags } from './GenreTags'

const TYPE = { text: 'Tiểu thuyết', comic: 'Truyện tranh' } as const
const STATUS = { ongoing: 'Đang ra', completed: 'Hoàn thành' } as const
// The windows slide (today and the 6 or 29 days before), so "7 ngày qua" is truer than "tuần này".
const PERIOD = { day: 'hôm nay', week: '7 ngày qua', month: '30 ngày qua' } as const

function metaText(s: StorySummary, kind: SortKey, period: Period | undefined, now: Date): string {
  switch (kind) {
    case 'views': return period && s.periodViews !== undefined ? `${formatCount(s.periodViews)} lượt đọc ${PERIOD[period]}` : `${formatCount(s.views)} lượt đọc`
    case 'rating': return s.ratingCount ? `★ ${s.rating.toFixed(1)}` : 'Chưa có đánh giá'
    case 'newest': return new Date(s.createdAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    case 'updated': return `${timeAgo(s.updatedAt, now)} trước`
  }
}

export function StoryListItem({ story, metaKind, period, now, audio = false }: { story: StorySummary; metaKind: SortKey; period?: Period; now: Date | string; audio?: boolean }) {
  return (
    <Link
      href={audio ? `/truyen/${story.slug}?mode=listen` : `/truyen/${story.slug}`}
      className="group flex gap-3 rounded-2xl border border-line bg-sf p-3 shadow-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac"
    >
      <Cover src={story.coverUrl} adult={story.adult} className="h-32 w-24 flex-none rounded-md" />
      {/* Fixed to the cover height (h-32); the summary shrinks and clips so text never grows the row */}
      <div className="flex h-32 min-w-0 flex-1 flex-col justify-between gap-1 overflow-hidden">
        <div className="truncate text-base leading-snug font-bold">{story.title}</div>
        <div className="truncate text-xs text-mu">{TYPE[story.type]} · {story.chapterCount} chương · {STATUS[story.status]}</div>
        <GenreTags genres={story.genres} />
        <p className="line-clamp-2 min-h-0 flex-1 overflow-hidden text-body leading-normal text-mu">{story.summary}</p>
        <div className="truncate text-xs text-mu">{story.author.name} · {metaText(story, metaKind, period, new Date(now))}</div>
      </div>
    </Link>
  )
}
