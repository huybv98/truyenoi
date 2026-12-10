import Link from 'next/link'
import { Rail } from '@/components/story/Rail'
import type { RecentComment } from '@/lib/api/types'
import { timeAgo } from '@/lib/format'

// `now` comes from the server so server and client markup agree.
export function RecentComments({ comments, now }: { comments: RecentComment[]; now: Date }) {
  return (
    <Rail variant="comments">
      {comments.map((c) => (
        <Link
          key={c.id}
          href={`/truyen/${c.story.slug}/binh-luan`}
          className="flex h-full min-w-0 flex-col gap-2 rounded-xl border border-bd p-3 text-left focus-visible:outline-2 focus-visible:outline-ac"
        >
          <div className="flex items-center gap-2 text-[12.5px]">
            <span aria-hidden className="flex size-[26px] flex-none items-center justify-center rounded-full bg-sf2 text-[10px] font-bold text-mu">
              {c.userName.split(' ').map((w) => w[0]).join('').slice(0, 2)}
            </span>
            <b className="truncate">{c.userName}</b>
            <span className="ml-auto flex-none text-xs text-mu">{timeAgo(c.createdAt, now)}</span>
          </div>
          <div className="line-clamp-2 text-[13px] leading-snug">{c.body}</div>
          <div className="mt-auto flex items-center gap-2 text-xs text-mu">
            {/* eslint-disable-next-line @next/next/no-img-element -- images are unoptimized by project rule */}
            <img src={c.story.coverUrl} alt="" width={22} height={29} className="w-[22px] flex-none rounded-[4px]" />
            <span className="truncate">{c.story.title}</span>
            {c.chapterN !== null && <span className="ml-auto flex-none rounded-[5px] bg-acs px-1.5 py-px text-[11px] font-semibold whitespace-nowrap text-ac">Chương {c.chapterN}</span>}
          </div>
        </Link>
      ))}
    </Rail>
  )
}
