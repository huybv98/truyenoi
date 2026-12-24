import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { useSession } from '@/api/session'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { GUTTER } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'

/** Any address the app does not know. Guests see it too, so it says nothing about the addresses that exist. */
export default function NotFound() {
  const { c, shadow } = useTheme()
  const { status } = useSession()
  // The router ignores a guest's way to the home screen: it is behind the guard.
  const start = () => (status === 'in' ? openHref('/') : router.replace('/dang-nhap'))
  return (
    <View style={styles.page}>
      <View style={[styles.card, { backgroundColor: c.sf, borderColor: c.bd, ...shadow(3) }]}>
        <Text accessibilityLabel="Lỗi 404" style={styles.number}>404</Text>
        <Text accessibilityRole="header" style={styles.title}>Không tìm thấy trang</Text>
        <Text style={[styles.sub, { color: c.mu }]}>Địa chỉ có thể bị gõ sai hoặc trang đã được chuyển.</Text>
        <Button size="lg" onPress={start} style={styles.button}>Về trang chủ</Button>
      </View>
    </View>
  )
}

// Sizes of the web's not-found.css, which stand outside the shared scale.
const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', paddingHorizontal: GUTTER, paddingVertical: 32 },
  card: { width: '100%', maxWidth: 340, alignSelf: 'center', padding: 18, borderRadius: 30, borderWidth: 1 },
  number: { fontSize: 86, lineHeight: 96, letterSpacing: -4.3, fontWeight: 800, textAlign: 'center' },
  title: { marginTop: 16, fontSize: 19, lineHeight: 26, letterSpacing: -0.76, fontWeight: 800, textAlign: 'center' },
  sub: { marginTop: 4, fontSize: 13, lineHeight: 20, fontWeight: 600, textAlign: 'center' },
  button: { marginTop: 16 },
})
