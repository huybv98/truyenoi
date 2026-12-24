import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useTheme } from '@/theme/ThemeProvider'
import { RADIUS } from '@/theme/tokens'
import { Text } from './Text'

const STILL_FAILING = 'Vẫn chưa kết nối được.'

/** Only the user starts a retry. A retry that works replaces this; still being here after a beat means it failed. */
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { c, shadow } = useTheme()
  const reduced = useReducedMotion()
  const [trying, setTrying] = useState(false)
  const [failed, setFailed] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const retry = () => {
    setTrying(true)
    onRetry()
    timer.current = setTimeout(() => {
      setTrying(false)
      setFailed(true)
      AccessibilityInfo.announceForAccessibility(STILL_FAILING)
    }, reduced ? 400 : 1500)
  }

  const action = trying ? 'Đang kết nối' : 'Thử lại'
  return (
    <View style={[styles.card, { backgroundColor: c.sf, borderColor: c.bd, ...shadow(3) }]}>
      <Text accessibilityRole="header" style={styles.title}>Đã có lỗi xảy ra. Vui lòng thử lại.</Text>
      <Text style={[styles.sub, { color: c.mu }]}>Máy chủ chưa phản hồi. Bạn thử lại sau ít giây nhé.</Text>
      <Text style={[styles.status, { color: c.mu }]}>{trying ? 'Đang kết nối lại…' : failed ? STILL_FAILING : ''}</Text>
      <Pressable
        accessibilityRole="button"
        // Android replaces a missing label by the word "busy" alone.
        accessibilityLabel={action}
        accessibilityState={{ disabled: trying, busy: trying }}
        disabled={trying}
        onPress={retry}
        style={[styles.button, { backgroundColor: c.fg }, trying && styles.off]}
      >
        {trying && <ActivityIndicator size={20} color={c.bg} />}
        <Text style={[styles.buttonText, { color: c.bg }]}>{action}</Text>
      </Pressable>
    </View>
  )
}

// Sizes of the web's error-widget.css, which stand outside the shared scale.
const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 340, alignSelf: 'center', padding: 18, borderRadius: 30, borderWidth: 1 },
  title: { marginTop: 6, fontSize: 17, lineHeight: 24, letterSpacing: -0.6, fontWeight: 800, textAlign: 'center' },
  sub: { marginTop: 5, fontSize: 13, lineHeight: 20, fontWeight: 600, textAlign: 'center' },
  status: { marginTop: 14, marginBottom: 12, fontSize: 12.5, lineHeight: 18, fontWeight: 800, textAlign: 'center' },
  button: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: RADIUS.xl },
  buttonText: { fontSize: 14.5, lineHeight: 20, fontWeight: 800 },
  off: { opacity: 0.55 },
})
