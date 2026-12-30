import Link from 'next/link'
import { AuthorDays } from '@/components/author/AuthorDays'
import { Crumbs } from '@/components/author/Crumbs'
import { getAuthorStats } from '@/server/services/author-stats'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Thống kê · Khu tác giả · Truyện Ơi', robots: { index: false, follow: false } }

const HEADS = ['Truyện', '7 ngày', '30 ngày', 'Tổng lượt đọc', 'Theo dõi', 'Đánh giá']
const LINK = 'inline-flex min-h-11 items-center font-medium text-ac focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11'

export default async function Page() {
  const viewer = await requireViewer('/tac-gia/thong-ke', 'author')
  const { days, stories } = await getAuthorStats(viewer)
  return (
    <div className="container-page pb-6">
      <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: 'Thống kê' }]} />
      <AuthorDays days={days} />
      <h2 id="stories-h" className="pt-5 pb-2 text-base font-bold">Từng truyện</h2>
      {stories.length === 0 ? <p className="text-sm text-mu">Bạn chưa có truyện nào.</p> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-sf p-2 shadow-3">
          <table aria-labelledby="stories-h" className="w-full min-w-[640px] border-collapse text-left text-body">
            <thead>
              <tr className="text-xs text-mu">{HEADS.map((h) => <th key={h} scope="col" className="p-2 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {stories.map((s) => (
                <tr key={s.id} className="border-t border-line">
                  <th scope="row" className="px-2 font-medium"><Link href={`/tac-gia/truyen/${s.id}/thong-ke`} className={LINK}>{s.title}</Link></th>
                  {[s.views7, s.views30, s.views, s.followers].map((n, i) => <td key={i} className="p-2 tabular-nums">{n.toLocaleString('vi-VN')}</td>)}
                  <td className="p-2 tabular-nums">{s.ratingCount ? `★ ${s.rating.toFixed(1)}` : 'Chưa có'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
