import { NotificationList } from '@/me/NotificationList'
import { SubHeader } from '@/nav/SubHeader'

export default function NotificationsScreen() {
  return (
    <>
      <SubHeader title="Thông báo" />
      <NotificationList />
    </>
  )
}
