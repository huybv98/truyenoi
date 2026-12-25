import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { NOTICE_KINDS } from '@truyenoi/api/account'
import { notifySettingsSchema } from '@truyenoi/api/schemas'
import type { NotifySettingsInput } from '@truyenoi/api/types'
import { Pressable, StyleSheet, View } from 'react-native'
import { api, sessionOver } from '@/api/client'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { CheckBox } from '@/ui/CheckBox'
import { Skeleton } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { Panel } from './Panel'

const PATH = '/api/v1/me/notify-settings'
const MINUTE = 60_000

/**
 * What the account receives by push on the web and by email. This phone gets no push, so the web's switch for that is not
 * here. Every control moves only once the change has been saved, so a failure never shows the wrong state.
 */
export function NotifySettings({ email }: { email: string }) {
  const { c } = useTheme()
  const toast = useToast()
  const queries = useQueryClient()
  const { data: settings, isError, refetch } = useQuery({ queryKey: qk.notifySettings, queryFn: ({ signal }) => api(PATH, notifySettingsSchema, { signal }), staleTime: MINUTE })
  useRefetchOnFocus(qk.notifySettings, MINUTE)
  const { mutate: save, isPending: busy } = useMutation({
    mutationFn: (input: NotifySettingsInput) => api(PATH, notifySettingsSchema, { method: 'PUT', body: JSON.stringify(input) }),
    onSuccess: async (saved) => {
      // A load on its way may be older than the change and would put the old setting back.
      await queries.cancelQueries({ queryKey: qk.notifySettings })
      queries.setQueryData(qk.notifySettings, saved)
    },
    onError: (error) => { if (!sessionOver(error)) toast(error.message, 'error') },
  })

  if (!settings) {
    return (
      <Panel title="Thông báo">
        {isError ? (
          <View style={styles.failed}>
            <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.body, { color: c.mu }]}>Không tải được cài đặt thông báo.</Text>
            <Button variant="outline" size="sm" onPress={() => void refetch()}>Thử lại</Button>
          </View>
        ) : <View accessible accessibilityLabel="Đang tải"><Skeleton style={styles.bone} /></View>}
      </Panel>
    )
  }
  const { kinds, emailDigest, emailVerified, emailAvailable } = settings
  const mailOff = busy || !(emailVerified || emailDigest)
  return (
    <Panel title="Thông báo">
      {emailAvailable && (
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: emailDigest, disabled: mailOff }} disabled={mailOff} onPress={() => save({ emailDigest: !emailDigest })} style={styles.row}>
          <View style={styles.words}>
            <Text>Email tóm tắt mỗi ngày</Text>
            <Text style={[FONT_SIZE.xs, { color: c.mu }]}>
              {emailVerified ? `Gửi tới ${email} khi có thông báo chưa đọc.` : 'Email chưa được xác minh. Đặt lại mật khẩu qua email một lần để xác minh.'}
            </Text>
          </View>
          <Track on={emailDigest} disabled={mailOff} />
        </Pressable>
      )}
      {emailAvailable && !emailVerified && (
        <Pressable accessibilityRole="link" onPress={() => openHref('/quen-mat-khau')} style={styles.link}>
          <Text style={[FONT_SIZE.sm, styles.linkText, { color: c.ac }]}>Đặt lại mật khẩu</Text>
        </Pressable>
      )}
      <Text style={[FONT_SIZE.xs, styles.legend, { color: c.mu }]}>Nhận về</Text>
      <View role="group" accessibilityLabel="Nhận về" style={styles.kinds}>
        {NOTICE_KINDS.map(({ value, label }) => {
          const checked = kinds.includes(value)
          return (
            <Pressable
              key={value}
              accessibilityRole="checkbox"
              accessibilityState={{ checked, disabled: busy }}
              disabled={busy}
              onPress={() => save({ kinds: NOTICE_KINDS.map((kind) => kind.value).filter((kind) => (kind === value ? !checked : kinds.includes(kind))) })}
              style={styles.kind}
            >
              <CheckBox checked={checked} disabled={busy} />
              <Text>{label}</Text>
            </Pressable>
          )
        })}
      </View>
    </Panel>
  )
}

/** The web's switch; the row around it is what is pressed. */
function Track({ on, disabled }: { on: boolean; disabled: boolean }) {
  const { c, dark } = useTheme()
  const thumb = !dark ? c.bg : on ? c['primary-foreground'] : c.fg
  return (
    <View style={[styles.track, { backgroundColor: on ? c.acb : c.bd, alignItems: on ? 'flex-end' : 'flex-start' }, disabled && styles.off]}>
      <View style={[styles.thumb, { backgroundColor: thumb }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  failed: { alignItems: 'flex-start', gap: 8, marginTop: 8 },
  bone: { height: 72, marginTop: 8 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4, paddingVertical: 4 },
  words: { flex: 1, gap: 2 },
  track: { width: 32, height: 18, justifyContent: 'center', padding: 1, borderRadius: 9 },
  thumb: { width: 16, height: 16, borderRadius: 8 },
  off: { opacity: 0.5 },
  link: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  linkText: { fontWeight: 600 },
  // At least 8: the accent room of Text would take taps from what is above.
  legend: { marginTop: 8 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  kind: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
})
