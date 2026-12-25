import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'

/** A raised card with its own heading. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  const { c, shadow } = useTheme()
  return (
    <View style={[styles.card, { backgroundColor: c.sf, borderColor: c.line }, shadow(3)]}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { padding: 16, borderWidth: 1, borderRadius: RADIUS['2xl'] },
  title: { fontWeight: 700 },
})
