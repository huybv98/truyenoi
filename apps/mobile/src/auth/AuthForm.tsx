import { useNavigation, useRouter } from 'expo-router'
import { openBrowserAsync } from 'expo-web-browser'
import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Keyboard, StyleSheet, View, type TextInputInstance } from 'react-native'
import { currentSession, signIn, signInWith, signUp, type Provider } from '@/api/auth'
import { useSession } from '@/api/session'
import { API_URL } from '@/api/url'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Text } from '@/ui/Text'
import { TOAST_FAILED, useToast } from '@/ui/Toast'
import { TextLink } from './AuthShell'
import { askPhone } from './phone-accounts'
import { ProviderButtons } from './ProviderButtons'

const NOT_IN = 'Không đăng nhập được. Thử lại.'
/** The form whose try the server accepted without anyone being in after it. Its session ended and took it away; the next one says so. */
let refused: 'login' | 'register' | null = null

/** One form for Đăng nhập and Đăng ký, as on the web. The name is public (shown on comments), so sign-up asks for it. */
export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const login = mode === 'login'
  const { c } = useTheme()
  const { refresh } = useSession()
  const router = useRouter()
  const navigation = useNavigation()
  const toast = useToast()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(() => (refused === mode ? NOT_IN : null))
  const [busy, setBusy] = useState<Provider | 'email' | null>(null)
  const emailField = useRef<TextInputInstance>(null)
  const passwordField = useRef<TextInputInstance>(null)

  const fail = (text: string) => {
    setError(text)
    AccessibilityInfo.announceForAccessibility(text)
  }

  useEffect(() => {
    if (refused !== mode) return
    refused = null
    AccessibilityInfo.announceForAccessibility(NOT_IN)
  }, [mode])

  /** The end of every way to sign in. */
  const finish = async (problem: string | null) => {
    if (!problem) {
      refused = mode
      // Once the person is known, app/_layout.tsx replaces this screen.
      await refresh()
      if (currentSession().used()) refused = null
    }
    setBusy(null)
    if (problem) fail(problem)
  }

  const withPhone = async (provider: Provider) => {
    if (busy) return
    Keyboard.dismiss()
    setError(null)
    setBusy(provider)
    const session = currentSession()
    const answer = await askPhone(provider)
    // The phone's sheet has no time limit. Whoever went to another form or is back in their own account meanwhile must not be
    // replaced by its answer. Nor whoever is just being signed in by the other form and came back to this one.
    if (answer === null || session !== currentSession() || !navigation.isFocused()) return setBusy(null)
    await finish(typeof answer === 'string' ? answer : await signInWith(provider, answer))
  }

  const submit = async () => {
    if (busy) return
    // The message stands above the button, where the keyboard may cover it.
    Keyboard.dismiss()
    if (!login && !name.trim()) return fail('Vui lòng nhập tên hiển thị.')
    if (!email.trim() || !password) return fail('Vui lòng nhập email và mật khẩu.')
    setError(null)
    setBusy('email')
    await finish(login ? await signIn(email.trim(), password) : await signUp(name.trim(), email.trim(), password))
  }

  const web = (path: string) => void openBrowserAsync(`${API_URL}${path}`).catch(() => toast(TOAST_FAILED, 'error'))

  return (
    <>
      <ProviderButtons busy={busy} onPress={(provider) => void withPhone(provider)} />
      <View style={styles.fields}>
        {!login && (
          <Input
            label="Tên hiển thị" placeholder="Tên hiện ở bình luận" maxLength={50} autoComplete="nickname"
            value={name} onChangeText={setName}
            returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => emailField.current?.focus()}
          />
        )}
        <Input
          ref={emailField} label="Email" placeholder="ban@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
          value={email} onChangeText={setEmail}
          returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordField.current?.focus()}
        />
        <Input
          ref={passwordField} label="Mật khẩu" placeholder="••••••••" secureTextEntry autoCapitalize="none" autoCorrect={false}
          autoComplete={login ? 'current-password' : 'new-password'}
          value={password} onChangeText={setPassword}
          returnKeyType="done" onSubmitEditing={() => void submit()}
        />
      </View>
      {login && <View style={styles.forgot}><TextLink onPress={() => router.push('/quen-mat-khau')}>Quên mật khẩu?</TextLink></View>}
      {error && <Text style={[FONT_SIZE.sm, styles.error, { color: c.destructive }]}>{error}</Text>}
      <Button size="lg" busy={busy === 'email'} disabled={busy !== null} onPress={() => void submit()} style={styles.submit}>{login ? 'Đăng nhập' : 'Đăng ký'}</Button>
      <View style={[styles.line, styles.other]}>
        <Text style={[FONT_SIZE.sm, { color: c.mu }]}>{login ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'}</Text>
        <TextLink bold onPress={() => (login ? router.push('/dang-ky') : router.dismissTo('/dang-nhap'))}>{login ? 'Đăng ký' : 'Đăng nhập'}</TextLink>
      </View>
      <View style={[styles.line, styles.terms]}>
        <Text style={[FONT_SIZE.sm, { color: c.mu }]}>Tiếp tục nghĩa là bạn đồng ý</Text>
        <TextLink onPress={() => web('/thong-tin/dieu-khoan')}>Điều khoản</TextLink>
        <Text style={[FONT_SIZE.sm, { color: c.mu }]}>và</Text>
        <TextLink onPress={() => web('/thong-tin/bao-mat')}>Chính sách bảo mật</TextLink>
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  fields: { gap: 12 },
  forgot: { alignItems: 'flex-end' },
  error: { marginTop: 8 },
  submit: { marginTop: 12 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 4 },
  other: { marginTop: 16 },
  // Text needs 8 above it: its accent room would take taps from the link of the line before.
  terms: { marginTop: 8 },
})
