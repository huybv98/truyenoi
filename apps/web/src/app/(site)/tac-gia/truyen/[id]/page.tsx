import { ChartBar, Eye, Files, PencilSimple, Plus } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { pageParam } from '@/lib/params'
import { vnShort } from '@/lib/schedule'
import { CancelSchedule } from '@/components/author/CancelSchedule'
import { ChapterReports } from '@/components/author/ChapterReports'
import { DeleteChapterButton, DeleteStoryButton } from '@/components/author/DeleteButtons'
import { Crumbs } from '@/components/author/Crumbs'
import { Cover } from '@/components/story/Cover'
import { Button } from '@/components/ui/button'
import { previewUrl } from '@/server/preview-url'
import { getAuthorDashboard, getAuthorStory, listAuthorChapters } from '@/server/services/author'
import { listChapterReports } from '@/server/services/chapter-reports'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Quản lý truyện · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ trang?: string; baoloi?: string }> }) {
  const [{ id }, { trang, baoloi }] = await Promise.all([params, searchParams])
  const pageNo = pageParam(trang)
  const viewer = await requireViewer(`/tac-gia/truyen/${id}`, 'author')
  const [story, list, dash, reports] = await Promise.all([getAuthorStory(id, viewer), listAuthorChapters(id, viewer, { page: pageNo, pageSize: 20 }), getAuthorDashboard(viewer), listChapterReports(id, viewer)])
  // Admins may open stories they do not own; those are absent from their dashboard, so the cover URL is built from the key.
  const summary = dash.stories.find((s) => s.id === id)
  const drafts = summary?.draftCount ?? 0
  const published = summary?.chapterCount ?? list.total - drafts
  const pager = 'inline-flex min-h-11 items-center rounded-lg border border-line bg-sf px-4 text-sm font-semibold shadow-1 focus-visible:outline-2 focus-visible:outline-ac md:min-h-9 md:pointer-coarse:min-h-11'
  return (
    <div className="container-page pb-6">
      <Crumbs items={[{ label: 'Khu tác giả', href: '/tac-gia' }, { label: story.title }]} />
      <div className="flex gap-3.5 pt-3">
        <Cover src={summary?.coverUrl ?? (story.coverKey ? previewUrl(story.coverKey) : '/cover-placeholder.svg')} className="h-32 w-24 flex-none" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-extrabold tracking-tight md:text-2xl">{story.title}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Button asChild><Link href={`/tac-gia/truyen/${id}/chuong/moi`}><Plus size={16} aria-hidden />Chương mới</Link></Button>
            {story.type === 'text' && <Button asChild variant="outline"><Link href={`/tac-gia/truyen/${id}/nhap`}><Files size={16} aria-hidden />Nhập nhiều chương</Link></Button>}
            <Button asChild variant="outline"><Link href={`/tac-gia/truyen/${id}/sua`}><PencilSimple size={16} aria-hidden />Sửa thông tin</Link></Button>
            <Button asChild variant="outline"><Link href={`/tac-gia/truyen/${id}/thong-ke`}><ChartBar size={16} aria-hidden />Thống kê</Link></Button>
            {summary && <Button asChild variant="outline"><Link href={`/truyen/${summary.slug}`}><Eye size={16} aria-hidden />Xem trang truyện</Link></Button>}
            <DeleteStoryButton storyId={id} title={story.title} />
          </div>
        </div>
      </div>
      <ChapterReports reports={reports} highlight={baoloi} />
      <div className="flex items-baseline justify-between pt-5 pb-2"><h2 className="text-base font-bold">Các chương</h2><span className="text-xs text-mu">{published} đã đăng · {drafts} nháp</span></div>
      {/* Full window width: two columns of chapters on wide screens; the first row of each column has no hairline. */}
      {list.items.length === 0 ? <p className="text-sm text-mu">Chưa có chương nào.</p> : (
        <ul className="grid rounded-2xl border border-line bg-sf px-3.5 shadow-3 xl:grid-cols-2 xl:gap-x-8 xl:[&>*:nth-child(2)]:border-t-0">
          {list.items.map((c) => (
            <li key={c.id} data-testid="author-chapter" className="flex flex-wrap items-center justify-between gap-3 border-t border-bd py-3 first:border-t-0">
              <div className="min-w-0 flex-1">
                <b className="block truncate font-semibold">Chương {c.n}: {c.title}</b>
                <div className="mt-0.5 text-xs text-mu"><span className={`rounded-sm px-2 py-px font-semibold ${c.status === 'published' ? 'bg-acs text-ac' : 'bg-sf2 text-fg'}`}>{c.status === 'draft' ? 'Nháp' : c.status === 'scheduled' ? `Hẹn đăng lúc ${vnShort(c.scheduledAt!)}` : 'Đã đăng'}</span> · {new Date(c.updatedAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {c.status === 'scheduled' && <CancelSchedule chapterId={c.id} />}
                <Button asChild size="sm" variant="outline"><Link href={`/tac-gia/chuong/${c.id}/sua`}><PencilSimple size={14} aria-hidden />Sửa</Link></Button>
                <Button asChild size="sm" variant="outline"><Link href={`/tac-gia/chuong/${c.id}/sua?xem=1`}><Eye size={14} aria-hidden />Xem trước</Link></Button>
                <DeleteChapterButton chapterId={c.id} label={`chương ${c.n}`} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {(pageNo > 1 || list.hasMore) && (
        <nav aria-label="Phân trang chương" className="flex items-center justify-between gap-2 pt-4">
          {pageNo > 1 ? <Link href={`/tac-gia/truyen/${id}?trang=${pageNo - 1}`} className={pager}>Trang trước</Link> : <span />}
          <span className="text-xs text-mu">Trang {pageNo}</span>
          {list.hasMore ? <Link href={`/tac-gia/truyen/${id}?trang=${pageNo + 1}`} className={pager}>Trang sau</Link> : <span />}
        </nav>
      )}
    </div>
  )
}
