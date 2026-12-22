import { NotificationList } from '@/components/notifications/NotificationList'
import { listNotifications } from '@/server/services/notifications'
import { requireViewer } from '@/server/session'

export const metadata = { title: 'Thông báo · Truyện Ơi', robots: { index: false, follow: false } }

export default async function Page() {
  const viewer = await requireViewer('/thong-bao')
  const items = await listNotifications(viewer.id)
  return (
    <div className="container-page pb-8">
      <NotificationList items={items} now={new Date().toISOString()} />
    </div>
  )
}
