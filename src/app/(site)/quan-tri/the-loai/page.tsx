import { AdminNav } from '@/components/admin/AdminNav'
import { GenresManager } from '@/components/admin/GenresManager'
import { listGenres } from '@/server/services/stories'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Thể loại · Quản trị · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  await requireViewer('/quan-tri/the-loai', 'admin')
  return (
    <div className="container-page pb-6">
      <AdminNav current="/quan-tri/the-loai" />
      <h1 className="pt-3.5 text-xl font-extrabold tracking-tight md:text-2xl">Thể loại</h1>
      <p className="pt-1 text-body text-mu">Thứ tự ở đây là thứ tự trong menu và bộ lọc. Đường dẫn của thể loại không đổi khi đổi tên.</p>
      <GenresManager initial={await listGenres()} />
    </div>
  )
}
