import { useSession } from '@/api/session'
import { DeleteAccountPanel } from '@/me/DeleteAccount'
import { FormScreen } from '@/me/FormScreen'
import { ProfileForm } from '@/me/ProfileForm'

export default function ProfileScreen() {
  const { me } = useSession()
  return (
    <FormScreen title="Sửa hồ sơ">
      {me && <><ProfileForm me={me} /><DeleteAccountPanel me={me} /></>}
    </FormScreen>
  )
}
