import { BlockedList } from '@/me/BlockedList'
import { SubHeader } from '@/nav/SubHeader'

export default function BlockedScreen() {
  return (
    <>
      <SubHeader title="Người đã chặn" />
      <BlockedList />
    </>
  )
}
