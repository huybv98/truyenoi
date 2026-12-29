import Link from 'next/link'
import { ActionQueue, type ActionRow } from '@/components/admin/ActionQueue'
import { AdminNav } from '@/components/admin/AdminNav'
import { AdultToggle } from '@/components/admin/AdultToggle'
import { DuplicatesTable } from '@/components/admin/DuplicatesTable'
import { ModerationQueue } from '@/components/admin/ModerationQueue'
import { StorageUsage } from '@/components/admin/StorageUsage'
import { UsersTable } from '@/components/admin/UsersTable'
import { QueuePager } from '@/components/admin/QueuePager'
import { SearchForm } from '@/components/admin/SearchForm'
import type { AdminReport, Paginated } from '@truyenoi/api/types'
import { formatCount } from '@truyenoi/api/format'
import { BAN_DESCRIPTION } from '@/lib/admin'
import { pageParam } from '@/lib/params'
import { getAdminOverview, listDuplicates, listModerationStories, listUsers } from '@/server/services/admin'
import { listAuthorApplications } from '@/server/services/applications'
import { listClaims } from '@/server/services/claims'
import { listReports, MUTE_DAYS } from '@/server/services/reports'
import { requireViewer } from '@/server/session'

const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
const LINK = 'inline-flex min-h-11 items-center font-medium focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11'
const QUEUE_SIZE = 20
const USERS_SIZE = 10

export const metadata = { title: 'Quản trị · Truyện Ơi', robots: { index: false, follow: false } }

type Search = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

// A page number past the end (a stale link after items were handled) shows the last page instead of an empty table.
async function paged<T>(load: (o: { page: number; pageSize: number }) => Promise<Paginated<T>>, raw: string | undefined, pageSize: number): Promise<Paginated<T>> {
  const first = await load({ page: pageParam(raw), pageSize })
  const last = Math.max(1, Math.ceil(first.total / pageSize))
  return first.page > last ? load({ page: last, pageSize }) : first
}

// What the report queue shows of one kind: its name, what a dialog calls the item, where its story link goes, and its own actions.
function reportKind(r: AdminReport, isAdmin: boolean, viewerId: string): { label: string; path?: string } & Pick<ActionRow, 'name' | 'quickLabel' | 'confirm' | 'noConfirm' | 'ban'> {
  switch (r.kind) {
    case 'comment': return { label: 'Bình luận', name: `bình luận của ${r.user.name}`, path: '/binh-luan' }
    case 'review': return { label: 'Đánh giá', name: `đánh giá của ${r.user.name}`, path: '/danh-gia' }
    // A reported chapter is the author's to fix: the queue only closes its reports.
    case 'chapter': return { label: 'Chương', name: r.body, path: `/chuong/${r.chapterN}`, quickLabel: 'Đã sửa', noConfirm: true }
    // Taking a story down is admin-only, as for a copyright claim; a mod opens the story and may close the reports.
    case 'story': return {
      label: 'Truyện', name: r.body, noConfirm: !isAdmin,
      confirm: { action: 'hide', label: 'Gỡ truyện', description: 'Truyện biến mất khỏi site như truyện bị từ chối và tác giả nhận thông báo. Khôi phục được ở Quản lý truyện.' },
    }
    case 'user': return {
      label: 'Người dùng', name: r.body,
      confirm: { action: 'hide', label: 'Khóa bình luận', description: `Người này không bình luận và đánh giá được trong ${MUTE_DAYS} ngày. Các báo cáo về người này được đóng.` },
      ...(isAdmin && r.id !== viewerId && { ban: { url: `/api/v1/admin/users/${encodeURIComponent(r.id)}/ban`, label: 'Khóa tài khoản', description: BAN_DESCRIPTION } }),
    }
  }
}

function reportRow(r: AdminReport, isAdmin: boolean, viewerId: string): ActionRow {
  const { label, path = '', ...row } = reportKind(r, isAdmin, viewerId)
  return {
    id: `${r.kind}/${r.id}`, path: `${r.kind}/${encodeURIComponent(r.id)}`, ...row,
    cells: [
      label,
      <div key="b" className="max-w-96 min-w-64 whitespace-pre-line">
        {r.stars !== null && <div className="font-semibold">{r.stars} sao</div>}
        {r.body || <span className="text-mu">Chỉ chấm sao</span>}
        <div className="mt-1 text-xs text-mu">Lý do: {r.reasons.join(' · ')}</div>
      </div>,
      r.user.name,
      r.story ? <Link key="s" href={`/truyen/${r.story.slug}${path}`} className={LINK}>{r.story.title}</Link> : <span key="s" className="text-mu">Không có</span>,
      r.reportCount, day(r.lastReportedAt),
    ],
  }
}

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  // Mods get the report queue, pending stories and the users table (to lift mutes); the rest is admin-only.
  const viewer = await requireViewer('/quan-tri', 'mod')
  const isAdmin = viewer.role === 'admin'
  const sp = await searchParams
  // Every table's page parameter, kept by the other tables' pagers.
  const params: Record<string, string> = {}
  for (const [k, v] of Object.entries(sp)) { const x = one(v); if (x !== undefined) params[k] = x }
  const [overview, users, duplicates, stories, applications, reports, claims] = await Promise.all([
    isAdmin ? getAdminOverview() : null, paged((o) => listUsers({ ...o, ...(params.q && { q: params.q }) }), params.trang, USERS_SIZE), isAdmin ? listDuplicates() : null,
    paged(listModerationStories, params.duyet, QUEUE_SIZE), isAdmin ? paged(listAuthorApplications, params.don, QUEUE_SIZE) : null,
    paged((o) => listReports({ ...o, kinds: ['comment', 'review', 'chapter', 'story', 'user'] }), params.baocao, QUEUE_SIZE), isAdmin ? paged(listClaims, params.khieunai, QUEUE_SIZE) : null,
  ])
  const pager = (p: Paginated<unknown>, param: string, label: string) => <QueuePager label={label} param={param} page={p.page} total={p.total} pageSize={p.pageSize} params={params} />
  const page = users.page
  const stats = overview && [[overview.pending, 'Chờ xử lý'], [overview.users, 'Người dùng'], [overview.stories, 'Truyện'], [overview.chapters, 'Chương'], [overview.authors, 'Tác giả']] as const
  return (
    <div className="container-page pb-6">
      {/* The app header already says "Quản trị". */}
      {isAdmin && <AdminNav current="/quan-tri" />}
      <h1 className="pt-3.5 text-xl font-extrabold tracking-tight max-md:sr-only md:text-2xl">{isAdmin ? 'Quản trị' : 'Kiểm duyệt'}</h1>
      {overview && stats && (
        <>
          <div className="mt-3.5 grid grid-cols-2 gap-3 md:grid-cols-5 md:gap-4">
            {/* Each total opens the per-day stats page. */}
            {stats.map(([v, l]) => (
              <Link key={l} href="/quan-tri/thong-ke" className="min-w-0 rounded-2xl border border-line bg-sf p-4 shadow-3 hover:border-ac focus-visible:outline-2 focus-visible:outline-ac">
                <b className="block text-xl font-extrabold tabular-nums md:text-2xl">{formatCount(v)}</b><span className="text-xs text-mu">{l}</span>
              </Link>
            ))}
          </div>
          <StorageUsage usage={overview.storage} />
        </>
      )}
      {/* Queues that need an admin come before the reference tables. The 18+ box saves through the author-area PATCH, which a mod may not call. */}
      <ModerationQueue
        title="Truyện chờ duyệt" empty="Không có truyện nào chờ duyệt." base="/api/v1/admin/stories"
        columns={['Truyện', 'Tác giả', 'Thể loại', 'Số chương', 'Ngày tạo', ...(isAdmin ? ['18+'] : [])]}
        pager={pager(stories, 'duyet', 'Phân trang truyện chờ duyệt')}
        rows={stories.items.map((s) => ({
          id: s.id, name: s.title,
          cells: [
            <Link key="t" href={`/truyen/${s.slug}`} className={LINK}>{s.title}</Link>, s.author.name, s.genres.map((g) => g.name).join(', '), s.chapterCount, day(s.createdAt),
            ...(isAdmin ? [<AdultToggle key="a" id={s.id} title={s.title} initial={s.adult} />] : []),
          ],
        }))}
      />
      {applications && <ModerationQueue
        title="Đơn đăng ký tác giả" empty="Không có đơn nào chờ duyệt." base="/api/v1/admin/author-applications"
        columns={['Người gửi', 'Bút danh', 'Giới thiệu', 'Link', 'Ngày gửi']}
        pager={pager(applications, 'don', 'Phân trang đơn đăng ký tác giả')}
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
      />}
      <ActionQueue
        title="Báo cáo" empty="Không có báo cáo nào cần xử lý." base="/api/v1/admin/reports" testId="report-row"
        columns={['Loại', 'Nội dung', 'Người bị báo', 'Truyện', 'Lượt báo cáo', 'Báo cáo gần nhất']}
        quick={{ action: 'dismiss', label: 'Bỏ qua' }}
        confirm={{ action: 'hide', label: 'Ẩn', description: 'Nội dung bị xóa hẳn, không khôi phục được; bình luận gốc mất cả các trả lời.', mute: true }}
        pager={pager(reports, 'baocao', 'Phân trang báo cáo')}
        rows={reports.items.map((r) => reportRow(r, isAdmin, viewer.id))}
      />
      {claims && <ActionQueue
        title="Khiếu nại bản quyền" empty="Không có khiếu nại nào đang mở." base="/api/v1/admin/copyright-claims" testId="claim-row"
        columns={['Truyện', 'Người gửi', 'Nội dung', 'Ngày gửi']}
        quick={{ action: 'dismiss', label: 'Bác bỏ' }}
        confirm={{ action: 'remove', label: 'Gỡ truyện', description: 'Truyện biến mất khỏi site như truyện bị từ chối và tác giả nhận thông báo. Mọi khiếu nại đang mở của truyện này cũng được đóng.' }}
        pager={pager(claims, 'khieunai', 'Phân trang khiếu nại')}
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
      />}
      <UsersTable
        key={page} viewerId={viewer.id} manage={isAdmin} initial={users.items} pager={pager(users, 'trang', 'Phân trang người dùng')}
        toolbar={<SearchForm id="users-q" label="Tìm theo tên hoặc email" value={params.q ?? ''} keep={Object.fromEntries(Object.entries(params).filter(([k]) => k !== 'q' && k !== 'trang'))} />}
      />
      {duplicates && <DuplicatesTable items={duplicates} />}
    </div>
  )
}
