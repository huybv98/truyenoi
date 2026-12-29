import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { sameEmail } from '@truyenoi/api/account'
import { ApiClientError } from '@truyenoi/api/client'
import { deletePreviewSchema, noContentSchema } from '@truyenoi/api/schemas'
import type { Me } from '@truyenoi/api/types'
import { useNavigation, useRouter } from 'expo-router'
import { useState } from 'react'
import { Keyboard, StyleSheet, View } from 'react-native'
import { currentSession, endSession, type AuthSession } from '@/api/auth'
import { api } from '@/api/client'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'
import { appleLink, builtFor, Canceled, newAppleCode } from '@/auth/phone-accounts'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { Panel } from './Panel'

const TITLE = 'Xóa tài khoản'
const DELETION = { mutationKey: ['delete-account'] }
/** Sessions with a deletion that was sent and of which nobody knows whether it worked. */
const inDoubt = new WeakSet<AuthSession>()
const isCode = (e: unknown, code: string) => e instanceof ApiClientError && e.code === code

function AdminNote() {
  const { c } = useTheme()
  return <Text style={[FONT_SIZE.body, styles.first, { color: c.mu }]}>Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước.</Text>
}

/** The way to the screen below, at the end of "Sửa hồ sơ". */
export function DeleteAccountPanel({ me }: { me: Me }) {
  const { c } = useTheme()
  return (
    <Panel title={TITLE}>
      {me.role === 'admin' ? <AdminNote /> : (
        <>
          <Text style={[FONT_SIZE.body, styles.first, { color: c.mu }]}>Xóa hẳn tài khoản cùng dữ liệu của bạn. Việc này không hoàn tác được.</Text>
          <Button variant="destructive" onPress={() => openHref('/toi/xoa-tai-khoan')} style={styles.start}>{TITLE}</Button>
        </>
      )}
    </Panel>
  )
}

/** Deleting cannot be undone, so the email must be typed; the server compares it again with the account of the session. */
export function DeleteAccount({ me }: { me: Me }) {
  return me.role === 'admin' ? <Panel title={TITLE}><AdminNote /></Panel> : <Form email={me.email} />
}

function Form({ email }: { email: string }) {
  const { c } = useTheme()
  const toast = useToast()
  const router = useRouter()
  const navigation = useNavigation()
  const queries = useQueryClient()
  const [typed, setTyped] = useState('')
  // Apple did not confirm. Whoever cannot get its yes must still be able to leave, so it is not asked again on this screen.
  const [withoutApple, setWithoutApple] = useState(false)

  const preview = useQuery({ queryKey: qk.deletePreview, queryFn: ({ signal }) => api('/api/v1/me/delete-preview', deletePreviewSchema, { signal }) })
  useRefetchOnFocus(qk.deletePreview, 0)
  // An older number does not count: a story may have been published on the web since.
  const known = preview.isSuccess && !preview.isFetching
  const stories = preview.data?.stories ?? 0

  // Only for the line below. Pressing asks again, since what is known here may be old or missing.
  const atApple = useQuery({ queryKey: qk.appleLink, queryFn: ({ signal }) => appleLink(signal), enabled: builtFor().includes('apple') })

  const { mutateAsync, error, reset } = useMutation({
    ...DELETION,
    // Never held back to be sent when the network returns.
    networkMode: 'always',
    mutationFn: async (confirmEmail: string) => {
      const session = currentSession()
      const appleCode = withoutApple ? undefined : await newAppleCode().finally(() => {
        // Not `assertCurrent`: its code means below that the server had answered, and here nothing was sent.
        if (session !== currentSession()) throw new ApiClientError(401, 'NOT_SENT', 'Phiên đăng nhập đã kết thúc')
      })
      return api('/api/v1/me', noContentSchema, { method: 'DELETE', body: JSON.stringify({ confirmEmail, appleCode }) }).catch((e: unknown) => {
        if (!(e instanceof ApiClientError && e.status >= 400 && e.status < 500)) inDoubt.add(session)
        throw e
      })
    },
  })
  // Of the session, not of this screen: it may be left and opened again while the server works.
  const busy = useIsMutating(DELETION) > 0
  const ready = known && sameEmail(typed, email)
  const fields = (error instanceof ApiClientError && error.fields) || {}

  const send = async () => {
    // Asked of the cache, since a second tap can come before this screen is drawn again.
    if (!ready || queries.isMutating(DELETION) > 0) return
    Keyboard.dismiss()
    const session = currentSession()
    try {
      await mutateAsync(typed)
    } catch (e) {
      if (e instanceof Canceled) return reset()
      if (isCode(e, 'APPLE')) setWithoutApple(true)
      // `api` says this only after a good answer: it is done, but a 401 of another call had ended the session before.
      if (isCode(e, 'SESSION_ENDED')) toast('Tài khoản vừa đăng xuất đã được xóa.')
      else if (isCode(e, 'NOT_SENT') && !inDoubt.has(session)) toast('Yêu cầu xóa tài khoản vừa đăng xuất chưa được gửi đi.', 'error')
      // The session ended, by this answer or while it was awaited, and nothing is known: this try or an earlier one may have
      // worked. The form is gone, though its `isFocused` still says true. Whoever is in now must not take it for their own account.
      else if (session !== currentSession()) toast(currentSession().used() ? 'Chưa rõ tài khoản vừa đăng xuất đã xóa chưa.' : 'Phiên đã hết. Đăng nhập lại để biết tài khoản đã xóa chưa.', 'error')
      // On this screen it stands in the form. Not "chưa xóa được": without an answer nobody knows.
      else if (e instanceof Error && !navigation.isFocused()) toast(`${TITLE}: ${e.message}`, 'error')
      return
    }
    // Not `signOut`: the server has no session left to end.
    endSession(session)
    toast('Đã xóa tài khoản.')
  }

  return (
    <Panel title="Xóa tài khoản?">
      <View style={styles.form}>
        <Text style={[FONT_SIZE.sm, { color: c.mu }]}>Hồ sơ, tiến độ đọc, truyện theo dõi, bình luận (kèm các trả lời bên dưới) và đánh giá của bạn bị xóa hẳn, không khôi phục được.</Text>
        {stories > 0 && <Text style={[FONT_SIZE.body, styles.stories, { color: c.destructive }]}>{stories} truyện của bạn cùng mọi chương sẽ bị xóa</Text>}
        {atApple.data && !withoutApple && <Text style={[FONT_SIZE.sm, { color: c.mu }]}>Tài khoản này có đăng nhập bằng Apple: Apple sẽ hỏi bạn xác nhận trước khi xóa.</Text>}
        {preview.isError && !preview.isFetching && (
          <View style={styles.failed}>
            <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.body, { color: c.mu }]}>Chưa kiểm tra được bạn có bao nhiêu truyện sẽ bị xóa.</Text>
            <Button variant="outline" size="sm" onPress={() => void preview.refetch()}>Thử lại</Button>
          </View>
        )}
        <Input
          label={`Gõ email ${email} để xác nhận`} inputMode="email" autoComplete="off" autoCapitalize="none" autoCorrect={false} spellCheck={false}
          editable={!busy} value={typed} onChangeText={setTyped} error={fields.confirmEmail} returnKeyType="done" onSubmitEditing={() => void send()}
        />
        {error && !fields.confirmEmail && <Text accessibilityLiveRegion="assertive" style={[FONT_SIZE.body, { color: c.destructive }]}>{error.message}{isCode(error, 'APPLE') && ' Bấm "Xóa vĩnh viễn" lần nữa thì tài khoản bị xóa mà không gỡ được liên kết ở Apple.'}</Text>}
        <Button variant="destructive" busy={busy} disabled={!ready} onPress={() => void send()}>Xóa vĩnh viễn</Button>
        <Button variant="outline" disabled={busy} onPress={() => (router.canGoBack() ? router.back() : openHref('/toi'))}>Hủy</Button>
      </View>
    </Panel>
  )
}

const styles = StyleSheet.create({
  first: { marginTop: 12 },
  start: { alignSelf: 'flex-start', marginTop: 12 },
  form: { gap: 16, marginTop: 8 },
  stories: { fontWeight: 700 },
  failed: { alignItems: 'flex-start', gap: 8 },
})
