import Link from 'next/link'
import { AdminNav } from '@/components/admin/AdminNav'
import { DailyTable } from '@/components/stats/DailyTable'
import { formatCount } from '@truyenoi/api/format'
import { getAdminStats, STATS_DAYS } from '@/server/services/admin-stats'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Thống kê · Quản trị · Truyện Ơi', robots: { index: false, follow: false } }

const COLUMNS = [['users', 'Người dùng mới'], ['stories', 'Truyện mới'], ['chapters', 'Chương đăng'], ['comments', 'Bình luận'], ['reviews', 'Đánh giá'], ['views', 'Lượt đọc']] as const
const LINK = 'inline-flex min-h-11 items-center font-medium focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11'

export default async function Page() {
  const viewer = await requireViewer('/quan-tri/thong-ke', 'admin')
  const { days, top } = await getAdminStats(viewer)
  return (
    <div className="container-page pb-6">
      <AdminNav current="/quan-tri/thong-ke" />
      <h1 className="pt-3.5 text-xl font-extrabold tracking-tight md:text-2xl">Thống kê</h1>
      <p className="pt-1 text-body text-mu">{STATS_DAYS} ngày gần nhất theo giờ Việt Nam, mới nhất ở trên.</p>
      <DailyTable days={days} columns={COLUMNS} />
      <section className="mt-5" aria-labelledby="top-h">
        <h2 id="top-h" className="pb-2 text-base font-bold">Đọc nhiều nhất 7 ngày</h2>
        {top.length === 0 && <p className="text-sm text-mu">Chưa có truyện nào được đọc.</p>}
        {top.length > 0 && (
          <ol className="rounded-2xl border border-line bg-sf p-2 shadow-3" data-testid="stats-top">
            {top.map((s, i) => (
              <li key={s.id} className="flex items-center gap-3 border-line px-2 not-first:border-t">
                <span className="w-6 text-right font-bold tabular-nums text-mu">{i + 1}</span>
                <Link href={`/truyen/${s.slug}`} className={`${LINK} min-w-0 flex-1 truncate`}>{s.title}</Link>
                {s.adult && <span className="text-xs font-semibold text-mu">18+</span>}
                <span className="tabular-nums">{formatCount(s.periodViews)} lượt</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
