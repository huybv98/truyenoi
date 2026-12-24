import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from './Button'
import { Text } from './Text'

/** What stands in the place of a page that does not exist. `children` come above the way home. */
export function NotFoundCard({ onHome, children }: { onHome: () => void; children?: ReactNode }) {
  const { c, shadow } = useTheme()
  return (
    <View style={[styles.card, { backgroundColor: c.sf, borderColor: c.bd, ...shadow(3) }]}>
      <Text accessibilityLabel="Lỗi 404" style={styles.number}>404</Text>
      <Text accessibilityRole="header" style={styles.title}>Không tìm thấy trang</Text>
      <Text style={[styles.sub, { color: c.mu }]}>Địa chỉ có thể bị gõ sai hoặc trang đã được chuyển.</Text>
      {children}
      <Button size="lg" onPress={onHome} style={styles.button}>Về trang chủ</Button>
    </View>
  )
}

// Sizes of the web's not-found.css, which stand outside the shared scale.
const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 340, alignSelf: 'center', padding: 18, borderRadius: 30, borderWidth: 1 },
  number: { fontSize: 86, lineHeight: 96, letterSpacing: -4.3, fontWeight: 800, textAlign: 'center' },
  title: { marginTop: 16, fontSize: 19, lineHeight: 26, letterSpacing: -0.76, fontWeight: 800, textAlign: 'center' },
  sub: { marginTop: 4, fontSize: 13, lineHeight: 20, fontWeight: 600, textAlign: 'center' },
  button: { marginTop: 16 },
})
