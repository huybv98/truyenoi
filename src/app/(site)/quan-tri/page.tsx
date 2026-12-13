import Link from 'next/link'
import { ActionQueue } from '@/components/admin/ActionQueue'
import { AdultToggle } from '@/components/admin/AdultToggle'
import { DuplicatesTable } from '@/components/admin/DuplicatesTable'
import { ModerationQueue } from '@/components/admin/ModerationQueue'
import { StorageUsage } from '@/components/admin/StorageUsage'
import { UsersTable } from '@/components/admin/UsersTable'
import { formatCount } from '@/lib/format'
import { pageParam } from '@/lib/params'
import { getAdminOverview, listDuplicates, listModerationStories, listUsers } from '@/server/services/admin'
import { listAuthorApplications } from '@/server/services/applications'
import { listClaims } from '@/server/services/claims'
import { listReports } from '@/server/services/reports'
import { requireViewer } from '@/server/session'

const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
const LINK = 'inline-flex min-h-11 items-center font-medium focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11'
// shortcut: the queues show their 50 oldest items with no pager; add paging if a queue ever stays longer than that.
const QUEUE = { pageSize: 50 }

export const metadata = { title: 'Quản trị · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page({ searchParams }: { searchParams: Promise<{ trang?: string | string[] }> }) {
  const viewer = await requireViewer('/quan-tri', 'admin')
  const raw = (await searchParams).trang
  const pageSize = 10
  const [overview, first, duplicates, stories, applications, reports, claims] = await Promise.all([
    getAdminOverview(), listUsers({ page: pageParam(Array.isArray(raw) ? raw[0] : raw), pageSize }), listDuplicates(), listModerationStories(QUEUE), listAuthorApplications(QUEUE),
    listReports(QUEUE), listClaims(QUEUE),
  ])
  // A ?trang= past the end shows the last page instead of an empty table.
  const last = Math.max(1, Math.ceil(first.total / pageSize))
  const users = first.page > last ? await listUsers({ page: last, pageSize }) : first
  const page = users.page
  const stats = [[overview.pending, 'Chờ xử lý'], [overview.users, 'Người dùng'], [overview.stories, 'Truyện'], [overview.chapters, 'Chương'], [overview.authors, 'Tác giả']] as const
  return (
    <div className="container-page pb-6">
      {/* The app header already says "Quản trị". */}
      <h1 className="pt-3.5 text-xl font-extrabold tracking-tight max-md:sr-only md:text-2xl">Quản trị</h1>
      <div className="mt-3.5 grid grid-cols-2 gap-3 md:grid-cols-5 md:gap-4">
        {stats.map(([v, l]) => <div key={l} className="min-w-0 rounded-2xl border border-line bg-sf p-4 shadow-3"><b className="block text-xl font-extrabold tabular-nums md:text-2xl">{formatCount(v)}</b><span className="text-xs text-mu">{l}</span></div>)}
      </div>
      <StorageUsage usage={overview.storage} />
      {/* Queues that need an admin come before the reference tables. */}
      <ModerationQueue
        title="Truyện chờ duyệt" empty="Không có truyện nào chờ duyệt." base="/api/v1/admin/stories"
        columns={['Truyện', 'Tác giả', 'Thể loại', 'Số chương', 'Ngày tạo', '18+']}
        rows={stories.items.map((s) => ({
          id: s.id, name: s.title,
          cells: [
            <Link key="t" href={`/truyen/${s.slug}`} className={LINK}>{s.title}</Link>, s.author.name, s.genres.map((g) => g.name).join(', '), s.chapterCount, day(s.createdAt),
            <AdultToggle key="a" id={s.id} title={s.title} initial={s.adult} />,
          ],
        }))}
      />
      <ModerationQueue
        title="Đơn đăng ký tác giả" empty="Không có đơn nào chờ duyệt." base="/api/v1/admin/author-applications"
        columns={['Người gửi', 'Bút danh', 'Giới thiệu', 'Link', 'Ngày gửi']}
        rows={applications.items.map((a) => ({
          id: a.id, name: `đơn của ${a.user.name}`,
          cells: [
            // Name over email in one cell keeps the row short; only the users table below has an Email column.
            <div key="u">{a.user.name}<div className="text-mu">{a.user.email}</div></div>, a.penName,
            <p key="i" className="max-w-96 min-w-64 whitespace-pre-line">{a.intro}</p>,
            a.sampleUrl ? <a key="l" href={a.sampleUrl} target="_blank" rel="noopener noreferrer nofollow" className={LINK}>Mở link</a> : <span key="l" className="text-mu">Không có</span>,
            day(a.createdAt),
          ],
        }))}
      />
      <ActionQueue
        title="Báo cáo" empty="Không có báo cáo nào cần xử lý." base="/api/v1/admin/reports" testId="report-row"
        columns={['Loại', 'Nội dung', 'Người viết', 'Truyện', 'Lượt báo cáo', 'Báo cáo gần nhất']}
        quick={{ action: 'dismiss', label: 'Bỏ qua' }}
        confirm={{ action: 'hide', label: 'Ẩn', description: 'Nội dung bị xóa hẳn, không khôi phục được; bình luận gốc mất cả các trả lời.', mute: true }}
        rows={reports.items.map((r) => ({
          id: `${r.kind}/${r.id}`, path: `${r.kind}/${encodeURIComponent(r.id)}`, name: `${r.kind === 'comment' ? 'bình luận' : 'đánh giá'} của ${r.user.name}`,
          cells: [
            r.kind === 'comment' ? 'Bình luận' : 'Đánh giá',
            <div key="b" className="max-w-96 min-w-64 whitespace-pre-line">
              {r.stars !== null && <div className="font-semibold">{r.stars} sao</div>}
              {r.body || <span className="text-mu">Chỉ chấm sao</span>}
              <div className="mt-1 text-xs text-mu">Lý do: {r.reasons.join(' · ')}</div>
            </div>,
            r.user.name,
            <Link key="s" href={`/truyen/${r.story.slug}/${r.kind === 'comment' ? 'binh-luan' : 'danh-gia'}`} className={LINK}>{r.story.title}</Link>,
            r.reportCount, day(r.lastReportedAt),
          ],
        }))}
      />
      <ActionQueue
        title="Khiếu nại bản quyền" empty="Không có khiếu nại nào đang mở." base="/api/v1/admin/copyright-claims" testId="claim-row"
        columns={['Truyện', 'Người gửi', 'Nội dung', 'Ngày gửi']}
        quick={{ action: 'dismiss', label: 'Bác bỏ' }}
        confirm={{ action: 'remove', label: 'Gỡ truyện', description: 'Truyện biến mất khỏi site như truyện bị từ chối và tác giả nhận thông báo. Mọi khiếu nại đang mở của truyện này cũng được đóng.' }}
        rows={claims.items.map((c) => ({
          id: c.id, path: encodeURIComponent(c.id), name: c.story.title,
          cells: [
            <Link key="s" href={`/truyen/${c.story.slug}`} className={LINK}>{c.story.title}</Link>,
            <div key="u">{c.name}<div className="text-mu">{c.email}</div></div>,
            <div key="d" className="max-w-96 min-w-64 whitespace-pre-line">
              {c.description}
              {c.evidenceUrl && <div><a href={c.evidenceUrl} target="_blank" rel="noopener noreferrer nofollow" className={LINK}>Mở link bằng chứng</a></div>}
            </div>,
            day(c.createdAt),
          ],
        }))}
      />
      <UsersTable key={page} viewerId={viewer.id} initial={users.items} page={users.page} total={users.total} pageSize={users.pageSize} hasMore={users.hasMore} />
      <DuplicatesTable items={duplicates} />
    </div>
  )
}
