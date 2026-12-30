import { AuthorDays } from '@/components/author/AuthorDays'
import { Crumbs } from '@/components/author/Crumbs'
import { getStoryStats, STOPPED_AFTER_DAYS } from '@/server/services/author-stats'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Thống kê truyện · Truyện Ơi', robots: { index: false, follow: false } }

const num = (n: number) => n.toLocaleString('vi-VN')

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const viewer = await requireViewer(`/tac-gia/truyen/${id}/thong-ke`, 'author')
  const { title, days, readers: r } = await getStoryStats(id, viewer)
  return (
    <div className="container-page pb-6">
      <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: title, href: `/tac-gia/truyen/${id}` }, { label: 'Thống kê' }]} />
      <AuthorDays days={days} />
      <section aria-labelledby="stops-h" className="mt-5">
        <h2 id="stops-h" className="pb-2 text-base font-bold">Dừng đọc giữa chừng</h2>
        <div className="rounded-2xl border border-line bg-sf p-4 text-body shadow-3">
          {r.readers === 0 ? <p>Chưa có ai đọc truyện này.</p> : <p>{num(r.readers)} người đã đọc, {num(r.caughtUp)} người đang ở chương mới nhất.</p>}
          {r.readers > 0 && r.stopped === 0 && <p className="pt-1 text-mu">Không có ai bỏ dở quá {STOPPED_AFTER_DAYS} ngày.</p>}
          {r.stopped > 0 && (
            <>
              <p className="pt-1 text-mu">{num(r.stopped)} người không đọc tiếp trong {STOPPED_AFTER_DAYS} ngày qua dù đã có chương sau. Họ dừng nhiều nhất ở:</p>
              <ol className="mt-2">
                {r.stops.map((s) => (
                  <li key={s.n} className="flex items-center justify-between gap-3 border-line py-2 not-first:border-t">
                    <span className="font-medium">Chương {s.n}</span>
                    <span className="tabular-nums">{num(s.readers)} người</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
