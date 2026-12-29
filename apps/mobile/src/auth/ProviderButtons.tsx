import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AppleAuthenticationButton, AppleAuthenticationButtonStyle, AppleAuthenticationButtonType } from 'expo-apple-authentication'
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native'
import type { Provider } from '@/api/auth'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'
import logo from '../../assets/google.png'
import { builtFor, loadProviders } from './phone-accounts'

/** Google's own file (its branding guidelines allow no other "G", and no other colours for it). */
const GoogleLogo = () => <Image source={logo} style={styles.logo} />

/** Above the form, as on the web. Nothing at all in a build without the ids. */
export function ProviderButtons({ busy, onPress }: { busy: Provider | 'email' | null; onPress: (provider: Provider) => void }) {
  const { c, dark } = useTheme()
  const built = builtFor()
  const { data } = useQuery({
    queryKey: qk.authProviders, queryFn: ({ signal }) => loadProviders(signal), enabled: built.length > 0,
    // Every try to sign in empties the cache, and the buttons must not blink.
    placeholderData: keepPreviousData,
  })
  useRefetchOnFocus(qk.authProviders, 60_000)
  if (built.length === 0) return null

  const shown = built.every((provider) => data?.[provider])
  return (
    // Until the server has said yes this only keeps the room: the field that someone types in must not move.
    <View style={!shown && styles.room} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
      {built.includes('apple') && (
        <View style={busy && styles.off}>
          {/* Apple's button has no look for "busy" and no way to be off: meanwhile the view around it speaks for it. */}
          <View accessible={busy !== null} accessibilityRole="button" accessibilityLabel="Tiếp tục với Apple" accessibilityState={{ disabled: busy !== null, busy: busy === 'apple' }}>
            <View accessibilityElementsHidden={busy !== null}>
              <AppleAuthenticationButton
                buttonType={AppleAuthenticationButtonType.CONTINUE} buttonStyle={dark ? AppleAuthenticationButtonStyle.WHITE : AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={RADIUS.lg} style={styles.apple} onPress={() => onPress('apple')}
              />
            </View>
            {/* The button is black in light mode and white in dark mode, as this is not. */}
            {busy === 'apple' && <ActivityIndicator size={16} color={c.sf} style={styles.working} />}
          </View>
          <Text style={[FONT_SIZE.sm, styles.hint, { color: c.mu }]}>Chọn &quot;Ẩn email&quot; khi tiếp tục với Apple sẽ tạo một tài khoản mới, không vào tài khoản bạn đang có.</Text>
        </View>
      )}
      <Button variant="google" size="lg" icon={GoogleLogo} busy={busy === 'google'} disabled={busy !== null} onPress={() => onPress('google')}>Tiếp tục với Google</Button>
      <View style={styles.or}>
        <View style={[styles.line, { backgroundColor: c.bd }]} />
        <Text style={[FONT_SIZE.sm, { color: c.mu }]}>hoặc</Text>
        <View style={[styles.line, { backgroundColor: c.bd }]} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  room: { opacity: 0, pointerEvents: 'none' },
  off: { opacity: 0.5, pointerEvents: 'none' },
  // As high as the button below: Apple's may not be the smaller one.
  apple: { height: 48 },
  working: { position: 'absolute', left: 20, top: 16 },
  hint: { marginTop: 8, marginBottom: 12 },
  logo: { width: 20, height: 20 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 16 },
  line: { flex: 1, height: 1 },
})
