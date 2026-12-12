import { ListBullets, PencilSimple, Plus } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { AuthorDashboard as Data } from '@/lib/api/types'
import { formatCount } from '@/lib/format'
import { Cover } from '@/components/story/Cover'
import { Button } from '@/components/ui/button'
import { QuotaBars } from './QuotaBars'

const TYPE = { text: 'Tiểu thuyết', comic: 'Truyện tranh' } as const
const STATUS = { ongoing: 'Đang ra', completed: 'Hoàn thành' } as const
const BTN = 'min-h-11 md:min-h-8 md:pointer-coarse:min-h-11'

export function AuthorDashboard({ data }: { data: Data }) {
  const stats = [[data.storyCount, 'Truyện'], [data.publishedChapters, 'Chương đã đăng'], [formatCount(data.totalViews), 'Lượt đọc']] as const
  return (
    <div className="container-page pb-6">
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5">
          <h1 className="text-xl font-bold">Khu tác giả</h1>
          <Button asChild className={BTN}><Link href="/tac-gia/truyen/moi"><Plus size={16} aria-hidden />Tạo truyện mới</Link></Button>
        </div>
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {stats.map(([v, l]) => <div key={l} className="min-w-0 rounded-xl bg-sf px-3.5 py-3"><b className="block text-lg tabular-nums">{v}</b><span className="text-xs text-mu">{l}</span></div>)}
          <QuotaBars image={data.image} audio={data.audio} />
        </div>
        <h2 className="pt-5 pb-2 text-base font-bold">Truyện của tôi</h2>
        {data.stories.length === 0 && <p className="text-sm text-mu">Bạn chưa có truyện nào.</p>}
        <ul>
          {data.stories.map((s) => (
            <li key={s.id} data-testid="author-story" className="flex gap-3.5 border-b border-bd py-3">
              <Link href={`/tac-gia/truyen/${s.id}`} aria-label={s.title} tabIndex={-1} className="flex-none"><Cover src={s.coverUrl} className="h-28 w-[84px]" /></Link>
              <div className="min-w-0 flex-1">
                <Link href={`/tac-gia/truyen/${s.id}`} className="block truncate text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-ac">{s.title}</Link>
                <div className="mt-0.5 text-xs text-mu">{TYPE[s.type]} · {s.chapterCount} chương · {STATUS[s.status]}</div>
                <div className="mt-0.5 text-xs text-mu">{formatCount(s.views)} lượt đọc · ★ {s.rating.toFixed(1)}{s.draftCount > 0 && <> · <span className="rounded bg-acs px-1.5 py-px font-semibold text-ac">{s.draftCount} nháp</span></>}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button asChild size="sm" className={BTN}><Link href={`/tac-gia/truyen/${s.id}/chuong/moi`}><Plus size={14} aria-hidden />Chương mới</Link></Button>
                  <Button asChild size="sm" variant="outline" className={BTN}><Link href={`/tac-gia/truyen/${s.id}/sua`}><PencilSimple size={14} aria-hidden />Sửa truyện</Link></Button>
                  <Button asChild size="sm" variant="outline" className={BTN}><Link href={`/tac-gia/truyen/${s.id}`}><ListBullets size={14} aria-hidden />Các chương</Link></Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
