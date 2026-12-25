import { useSession } from '@/api/session'
import { DeleteAccount } from '@/me/DeleteAccount'
import { FormScreen } from '@/me/FormScreen'

export default function DeleteAccountScreen() {
  const { me } = useSession()
  return <FormScreen title="Xóa tài khoản">{me && <DeleteAccount me={me} />}</FormScreen>
}
