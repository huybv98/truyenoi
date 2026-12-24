import type { Icon } from 'phosphor-react-native'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { RADIUS } from '@/theme/tokens'
import { Text } from './Text'

export function EmptyState({ icon: IconCmp, title, children }: { icon?: Icon; title: string; children?: ReactNode }) {
  const { c } = useTheme()
  return (
    <View style={styles.box}>
      {IconCmp && <View aria-hidden style={[styles.icon, { backgroundColor: c.acs }]}><IconCmp size={28} color={c.ac} /></View>}
      <Text style={styles.title}>{title}</Text>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingVertical: 48 },
  icon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS['2xl'] },
  title: { fontWeight: 700, textAlign: 'center' },
})
