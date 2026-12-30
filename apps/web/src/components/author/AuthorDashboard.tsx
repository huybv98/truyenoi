import { ChartBar, ListBullets, PencilSimple, Plus } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { AuthorDashboard as Data } from '@truyenoi/api/types'
import { formatCount } from '@truyenoi/api/format'
import { Cover } from '@/components/story/Cover'
import { Button } from '@/components/ui/button'
import { QuotaBars } from './QuotaBars'

const TYPE = { text: 'Tiểu thuyết', comic: 'Truyện tranh' } as const
const STATUS = { ongoing: 'Đang ra', completed: 'Hoàn thành' } as const

// Full window width (SiteChrome): stories are cards in a grid so a wide screen fills with stories, not empty rows.
export function AuthorDashboard({ data }: { data: Data }) {
  const stats = [[data.storyCount, 'Truyện'], [data.publishedChapters, 'Chương đã đăng'], [formatCount(data.totalViews), 'Lượt đọc']] as const
  return (
    <div className="container-page pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5">
        {/* The app header already says "Khu tác giả"; the buttons then take the row. */}
        <h1 className="text-xl font-extrabold tracking-tight max-md:sr-only md:text-2xl">Khu tác giả</h1>
        <div className="flex gap-2 max-md:w-full">
          <Button asChild variant="outline" className="max-md:flex-1"><Link href="/tac-gia/thong-ke"><ChartBar size={16} aria-hidden />Thống kê</Link></Button>
          <Button asChild className="max-md:flex-1"><Link href="/tac-gia/truyen/moi"><Plus size={16} aria-hidden />Tạo truyện mới</Link></Button>
        </div>
      </div>
      {/* On web the quota card sets the row height; the stat cards centre their number instead of leaving a gap below it.
          Web only: on the app the quota card has its own row, and a label wrapping to two lines would break the shared top line. */}
      <div className="mt-3.5 grid grid-cols-3 gap-2.5 md:grid-cols-4 md:gap-4">
        {stats.map(([v, l]) => <div key={l} data-testid="author-stat" className="min-w-0 rounded-2xl border border-line bg-sf p-3 shadow-3 md:flex md:flex-col md:justify-center md:p-4"><b className="block text-xl font-extrabold tabular-nums md:text-2xl">{v}</b><span className="text-xs text-mu">{l}</span></div>)}
        <QuotaBars image={data.image} audio={data.audio} />
      </div>
      <h2 className="pt-5 pb-2 text-base font-bold">Truyện của tôi</h2>
      {data.stories.length === 0 ? <p className="text-sm text-mu">Bạn chưa có truyện nào.</p> : (
        <ul className="grid gap-3 md:grid-cols-2 md:gap-4 2xl:grid-cols-3">
          {data.stories.map((s) => (
            // App: the buttons take the card's full width under the cover, so they do not stack one per row beside it.
            <li key={s.id} data-testid="author-story" className="grid min-w-0 grid-cols-[84px_minmax(0,1fr)] content-start gap-x-3.5 gap-y-2.5 rounded-2xl border border-line bg-sf p-3.5 shadow-3">
              <Link href={`/tac-gia/truyen/${s.id}`} aria-label={s.title} tabIndex={-1} className="md:row-span-2"><Cover src={s.coverUrl} className="h-28 w-[84px]" /></Link>
              <div className="min-w-0">
                <Link href={`/tac-gia/truyen/${s.id}`} className="-my-2.5 block truncate py-2.5 text-base font-bold focus-visible:outline-2 focus-visible:outline-ac">{s.title}</Link>
                <div className="mt-0.5 text-xs text-mu">{TYPE[s.type]} · {s.chapterCount} chương · {STATUS[s.status]}</div>
                <div className="mt-0.5 text-xs text-mu">{formatCount(s.views)} lượt đọc · {s.ratingCount ? `★ ${s.rating.toFixed(1)}` : 'Chưa có đánh giá'}{s.draftCount > 0 && <> · <span className="rounded-sm bg-acs px-2 py-px font-semibold text-ac">{s.draftCount} nháp</span></>}</div>
                {/* Readers cannot see the story until an admin approves it, so the author is told why it is missing. */}
                {s.moderation === 'pending' && <div className="mt-1 text-xs"><span className="rounded-sm bg-sf2 px-2 py-px font-semibold">Chờ duyệt</span></div>}
                {s.moderation === 'rejected' && <p className="mt-1 text-xs text-destructive">Bị từ chối: {s.moderationNote}</p>}
              </div>
              <div className="col-span-2 flex flex-wrap gap-1.5 md:col-span-1">
                <Button asChild size="sm"><Link href={`/tac-gia/truyen/${s.id}/chuong/moi`}><Plus size={14} aria-hidden />Chương mới</Link></Button>
                <Button asChild size="sm" variant="outline"><Link href={`/tac-gia/truyen/${s.id}/sua`}><PencilSimple size={14} aria-hidden />Sửa truyện</Link></Button>
                <Button asChild size="sm" variant="outline"><Link href={`/tac-gia/truyen/${s.id}`}><ListBullets size={14} aria-hidden />Các chương</Link></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
