import Form from 'next/form'
import { AdminNav } from '@/components/admin/AdminNav'
import { AdminStoriesTable } from '@/components/admin/AdminStoriesTable'
import { QueuePager } from '@/components/admin/QueuePager'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { pageParam } from '@/lib/params'
import { listAdminStories, type AdminStoryStatus } from '@/server/services/admin-stories'
import { isTakenDown, REPORT_TAKEDOWN_NOTE } from '@/server/services/claims'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Truyện · Quản trị · Truyện Ơi', robots: { index: false, follow: false } }

// URL value -> filter; anything else means "all".
const STATUS: Record<string, AdminStoryStatus> = { cho: 'pending', duyet: 'approved', 'tu-choi': 'rejected', go: 'taken-down' }
const AGE: Record<string, boolean> = { '18': true, thuong: false }
type Search = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  await requireViewer('/quan-tri/truyen', 'admin')
  const sp = await searchParams
  const q = one(sp.q).trim()
  const duyet = one(sp.duyet)
  const tuoi = one(sp.tuoi)
  const filter = { ...(q && { q }), status: STATUS[duyet], adult: AGE[tuoi] }
  let list = await listAdminStories({ ...filter, page: pageParam(one(sp.trang) || undefined) })
  // A page past the end (rows deleted meanwhile) shows the last page.
  const last = Math.max(1, Math.ceil(list.total / list.pageSize))
  if (list.page > last) list = await listAdminStories({ ...filter, page: last })
  const params: Record<string, string> = { ...(q && { q }), ...(STATUS[duyet] && { duyet }), ...(tuoi in AGE && { tuoi }) }
  return (
    <div className="container-page pb-6">
      <AdminNav current="/quan-tri/truyen" />
      <h1 className="pt-3.5 text-xl font-extrabold tracking-tight md:text-2xl">Quản lý truyện</h1>
      <Form action="/quan-tri/truyen" role="search" className="flex flex-wrap items-end gap-2 pt-3">
        <div className="grid flex-1 gap-1.5 md:max-w-80">
          <Label htmlFor="stories-q">Tên truyện hoặc tác giả</Label>
          <Input id="stories-q" name="q" type="search" defaultValue={q} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="stories-duyet">Trạng thái</Label>
          <NativeSelect id="stories-duyet" name="duyet" defaultValue={STATUS[duyet] ? duyet : ''}>
            <NativeSelectOption value="">Tất cả</NativeSelectOption>
            <NativeSelectOption value="cho">Chờ duyệt</NativeSelectOption>
            <NativeSelectOption value="duyet">Đã duyệt</NativeSelectOption>
            <NativeSelectOption value="tu-choi">Bị từ chối</NativeSelectOption>
            <NativeSelectOption value="go">Bị gỡ</NativeSelectOption>
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="stories-tuoi">Độ tuổi</Label>
          <NativeSelect id="stories-tuoi" name="tuoi" defaultValue={tuoi in AGE ? tuoi : ''}>
            <NativeSelectOption value="">Tất cả</NativeSelectOption>
            <NativeSelectOption value="18">18+</NativeSelectOption>
            <NativeSelectOption value="thuong">Không 18+</NativeSelectOption>
          </NativeSelect>
        </div>
        <Button type="submit" variant="outline">Lọc</Button>
      </Form>
      <p className="pt-3 text-body text-mu">{list.total} truyện</p>
      <AdminStoriesTable rows={list.items.map((story) => ({ story, takenDown: isTakenDown(story), byReport: story.moderationNote === REPORT_TAKEDOWN_NOTE }))} />
      <QueuePager label="Phân trang truyện" param="trang" path="/quan-tri/truyen" page={list.page} total={list.total} pageSize={list.pageSize} params={params} />
    </div>
  )
}
