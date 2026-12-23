import Link from 'next/link'
import { AdminNav } from '@/components/admin/AdminNav'
import { formatCount } from '@truyenoi/api/format'
import { getAdminStats, STATS_DAYS } from '@/server/services/admin-stats'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Thống kê · Quản trị · Truyện Ơi', robots: { index: false, follow: false } }

const COLUMNS = [['users', 'Người dùng mới'], ['stories', 'Truyện mới'], ['chapters', 'Chương đăng'], ['comments', 'Bình luận'], ['reviews', 'Đánh giá'], ['views', 'Lượt đọc']] as const
const LINK = 'inline-flex min-h-11 items-center font-medium focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11'
// "2026-12-19" -> "19/12"; the year is the same on nearly every row.
const dayLabel = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`

export default async function Page() {
  const viewer = await requireViewer('/quan-tri/thong-ke', 'admin')
  const { days, top } = await getAdminStats(viewer)
  // Each column's bars scale to that column's busiest day; a column of zeros draws no bars.
  const max = Object.fromEntries(COLUMNS.map(([k]) => [k, Math.max(0, ...days.map((d) => d[k]))]))
  return (
    <div className="container-page pb-6">
      <AdminNav current="/quan-tri/thong-ke" />
      <h1 className="pt-3.5 text-xl font-extrabold tracking-tight md:text-2xl">Thống kê</h1>
      <p className="pt-1 text-body text-mu">{STATS_DAYS} ngày gần nhất theo giờ Việt Nam, mới nhất ở trên.</p>
      <div className="mt-3.5 overflow-x-auto rounded-2xl border border-line bg-sf p-2 shadow-3">
        <table className="w-full min-w-[720px] border-collapse text-left text-body">
          <thead>
            <tr className="text-xs text-mu">
              <th scope="col" className="p-2 font-semibold">Ngày</th>
              {COLUMNS.map(([k, label]) => <th key={k} scope="col" className="p-2 font-semibold">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day} data-testid="stats-row" className="border-t border-line">
                <th scope="row" className="p-2 font-semibold tabular-nums"><time dateTime={d.day}>{dayLabel(d.day)}</time></th>
                {COLUMNS.map(([k]) => (
                  <td key={k} className="p-2">
                    <span className="block tabular-nums">{formatCount(d[k])}</span>
                    <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-ac" style={{ width: `${max[k] ? (d[k] / max[k]) * 100 : 0}%` }} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
