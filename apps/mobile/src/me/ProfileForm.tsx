import { useMutation } from '@tanstack/react-query'
import { NAME_MAX, nameError } from '@truyenoi/api/account'
import { ApiClientError } from '@truyenoi/api/client'
import { meSchema } from '@truyenoi/api/schemas'
import { AVATAR_SIZE } from '@truyenoi/api/upload'
import type { Me, ProfileInput } from '@truyenoi/api/types'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { useNavigation } from 'expo-router'
import { useState } from 'react'
import { Keyboard, StyleSheet, View } from 'react-native'
import { currentSession } from '@/api/auth'
import { api, assertCurrent, sessionOver } from '@/api/client'
import { useSession } from '@/api/session'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Text } from '@/ui/Text'
import { TOAST_FAILED, useToast } from '@/ui/Toast'
import { uploadAvatar } from './upload-avatar'

/** `picked` is the file of a new picture; `remove` takes the present one away and changes nothing else. */
type Change = { name: string; picked: string | null } | 'remove'

async function save(change: Change): Promise<Me> {
  const session = currentSession()
  const input: ProfileInput = change === 'remove' ? { avatarKey: null } : { name: change.name, ...(change.picked && { avatarKey: await uploadAvatar(change.picked) }) }
  assertCurrent(session)
  return api('/api/v1/me', meSchema, { method: 'PATCH', body: JSON.stringify(input) })
}

/** Display name and picture. A new picture is uploaded first and then saved with the name in one call, so a failure saves nothing. */
export function ProfileForm({ me }: { me: Me }) {
  const { c, shadow } = useTheme()
  const { refresh } = useSession()
  const toast = useToast()
  const navigation = useNavigation()
  const [name, setName] = useState(me.name)
  const [url, setUrl] = useState(me.avatarUrl)
  const [picked, setPicked] = useState<string | null>(null)
  const [wrongName, setWrongName] = useState<string | null>(null)
  const { mutate, reset, isPending: busy, isSuccess, error, variables } = useMutation({
    mutationFn: save,
    onSuccess: (saved) => {
      setName(saved.name)
      setUrl(saved.avatarUrl)
      setPicked(null)
      void refresh()
    },
    // On this screen it stands in the form.
    onError: (e) => { if (!sessionOver(e) && !navigation.isFocused()) toast(e.message, 'error') },
  })
  const fields = (error instanceof ApiClientError && error.fields) || {}

  // The phone's own picker shows the pictures and gives the app only the chosen one, so there is no permission to ask for.
  const pick = async () => {
    try {
      const { assets } = await launchImageLibraryAsync({ mediaTypes: ['images'] })
      if (assets?.[0]) setPicked(assets[0].uri)
    } catch { toast(TOAST_FAILED, 'error') }
  }
  const submit = () => {
    if (busy) return
    Keyboard.dismiss()
    const problem = nameError(name)
    setWrongName(problem)
    if (problem) reset()
    else mutate({ name: name.trim(), picked })
  }

  return (
    <View style={[styles.card, { backgroundColor: c.sf, borderColor: c.line }, shadow(3)]}>
      <View style={styles.picture}>
        <Avatar name={name || '?'} url={picked ?? url} size={64} />
        <View style={styles.choose}>
          <Text style={[FONT_SIZE.sm, styles.label]}>Ảnh đại diện</Text>
          <Button variant="outline" size="sm" disabled={busy} onPress={() => void pick()} style={styles.start}>Chọn ảnh</Button>
          <Text style={[FONT_SIZE.xs, styles.hint, { color: c.mu }]}>Ảnh được cắt vuông ở giữa, thu về {AVATAR_SIZE}×{AVATAR_SIZE}.</Text>
          {fields.avatarKey && <Text accessibilityLiveRegion="assertive" style={[FONT_SIZE.body, { color: c.destructive }]}>{fields.avatarKey}</Text>}
        </View>
      </View>
      <Input label="Tên hiển thị" maxLength={NAME_MAX} autoComplete="nickname" value={name} onChangeText={setName} error={wrongName ?? fields.name} returnKeyType="done" onSubmitEditing={submit} />
      {error && !fields.avatarKey && !fields.name && <Text accessibilityLiveRegion="assertive" style={[FONT_SIZE.body, { color: c.destructive }]}>{error.message}</Text>}
      {isSuccess && <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.body, { color: c.ac }]}>{variables === 'remove' ? 'Đã gỡ ảnh đại diện.' : 'Đã lưu hồ sơ.'}</Text>}
      <View style={styles.actions}>
        <Button busy={busy && variables !== 'remove'} disabled={busy} onPress={submit}>Lưu</Button>
        {url && <Button variant="outline" busy={busy && variables === 'remove'} disabled={busy} onPress={() => { setWrongName(null); mutate('remove') }}>Gỡ ảnh</Button>}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: 16, padding: 16, borderWidth: 1, borderRadius: RADIUS['2xl'] },
  picture: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  choose: { flex: 1, gap: 6 },
  label: { fontWeight: 500 },
  start: { alignSelf: 'flex-start' },
  // With the gap at least 8: the accent room of Text would take taps from the button.
  hint: { marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
