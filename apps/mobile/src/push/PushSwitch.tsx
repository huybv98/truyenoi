import { useMutation } from '@tanstack/react-query'
import { ApiClientError } from '@truyenoi/api/client'
import { Linking } from 'react-native'
import { sessionOver } from '@/api/client'
import { SettingRow, SwitchRow } from '@/me/SwitchRow'
import { Button } from '@/ui/Button'
import { useToast } from '@/ui/Toast'
import { usePush } from './register'

const TITLE = 'Thông báo trên thiết bị này'
const HINT = 'Báo ngay khi có chương mới, kể cả khi đã đóng app.'

/** Show it only when the server can send to the app. */
export function PushSwitch() {
  const toast = useToast()
  const { state, enable, disable } = usePush()
  const { mutate: flip, isPending: busy } = useMutation({
    mutationFn: () => (state === 'on' ? disable() : enable()),
    // The phone's own errors are English and say nothing to the person.
    onError: (error) => { if (!sessionOver(error)) toast(error instanceof ApiClientError ? error.message : 'Không bật được thông báo. Vui lòng thử lại.', 'error') },
  })

  if (state === 'on' || state === 'off') return <SwitchRow title={TITLE} hint={HINT} on={state === 'on'} disabled={busy} onPress={() => flip()} />
  if (state === 'denied') {
    return (
      <SettingRow title={TITLE} hint="Bạn đã chặn thông báo. Mở cài đặt của điện thoại để cho phép.">
        <Button variant="outline" size="sm" onPress={() => void Linking.openSettings()}>Mở cài đặt</Button>
      </SettingRow>
    )
  }
  // Before the state is known the row has its place already.
  return <SettingRow title={TITLE} hint={state === 'unsupported' ? 'Bản app này chưa nhận được thông báo đẩy.' : HINT} />
}
