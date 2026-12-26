import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Text } from '@/ui/Text'

/** A setting with its explanation; `children` stands at its end. */
export function SettingRow({ title, hint, children }: { title: string; hint: string; children?: ReactNode }) {
  const { c } = useTheme()
  return (
    <View style={styles.row}>
      <View style={styles.words}>
        <Text>{title}</Text>
        <Text style={[FONT_SIZE.xs, { color: c.mu }]}>{hint}</Text>
      </View>
      {children}
    </View>
  )
}

/** The web's switch; the row around it is what is pressed. */
export function SwitchRow({ title, hint, on, disabled, onPress }: { title: string; hint: string; on: boolean; disabled: boolean; onPress: () => void }) {
  const { c, dark } = useTheme()
  const thumb = !dark ? c.bg : on ? c['primary-foreground'] : c.fg
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on, disabled }} disabled={disabled} onPress={onPress}>
      <SettingRow title={title} hint={hint}>
        <View style={[styles.track, { backgroundColor: on ? c.acb : c.bd, alignItems: on ? 'flex-end' : 'flex-start' }, disabled && styles.off]}>
          <View style={[styles.thumb, { backgroundColor: thumb }]} />
        </View>
      </SettingRow>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4, paddingVertical: 4 },
  words: { flex: 1, gap: 2 },
  track: { width: 32, height: 18, justifyContent: 'center', padding: 1, borderRadius: 9 },
  thumb: { width: 16, height: 16, borderRadius: 8 },
  off: { opacity: 0.5 },
})
