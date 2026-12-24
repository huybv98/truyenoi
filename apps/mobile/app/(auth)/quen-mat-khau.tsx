import { useRouter } from 'expo-router'
import { useState } from 'react'
import { AccessibilityInfo, Keyboard, StyleSheet, View } from 'react-native'
import { requestPasswordReset } from '@/api/auth'
import { AuthShell, TextLink } from '@/auth/AuthShell'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Text } from '@/ui/Text'

/** The confirmation never says whether the email has an account. */
export default function ForgotPassword() {
  const { c } = useTheme()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const show = (text: string, failed: boolean) => {
    setMessage({ text, failed })
    AccessibilityInfo.announceForAccessibility(text)
  }

  const submit = async () => {
    if (busy) return
    const to = email.trim()
    Keyboard.dismiss()
    if (!to) return show('Vui lòng nhập email.', true)
    setMessage(null)
    setBusy(true)
    const problem = await requestPasswordReset(to)
    setBusy(false)
    show(problem ?? `Nếu ${to} đã đăng ký, chúng tôi đã gửi liên kết đặt lại mật khẩu.`, problem !== null)
  }

  return (
    <AuthShell title="Quên mật khẩu" subtitle="Nhập email, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.">
      <View style={styles.form}>
        <Input
          label="Email" placeholder="ban@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
          value={email} onChangeText={setEmail} returnKeyType="done" onSubmitEditing={() => void submit()}
        />
        <View>{message && <Text style={[FONT_SIZE.sm, message.failed && { color: c.destructive }]}>{message.text}</Text>}</View>
        <Button size="lg" busy={busy} onPress={() => void submit()}>Gửi liên kết</Button>
        <View style={styles.back}><TextLink onPress={() => router.dismissTo('/dang-nhap')}>Quay lại đăng nhập</TextLink></View>
      </View>
    </AuthShell>
  )
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  back: { alignItems: 'center' },
})
