import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Text } from './Text'

export function Segmented<T extends string>({ label, options, value, onChange }: {
  label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void
}) {
  const { c, shadow } = useTheme()
  return (
    <View role="group" accessibilityLabel={label} style={[styles.group, { backgroundColor: c.sf2 }]}>
      {options.map((o) => {
        const selected = o.value === value
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={[styles.option, selected && { backgroundColor: c.sf, borderColor: c.line, ...shadow(1) }]}
          >
            <Text style={[FONT_SIZE.body, styles.label, selected ? styles.on : [styles.off, { color: c.mu }]]}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: RADIUS.lg },
  // Each option gets the width of its text and an equal share of the rest, so a longer text has a wider option. The web's are
  // equally wide as long as every text fits; the same here would break the longest one into two lines. Large text wraps.
  option: { flexBasis: 'auto', flexGrow: 1, flexShrink: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderRadius: RADIUS.md, borderWidth: 1, borderColor: 'transparent' },
  label: { textAlign: 'center' },
  on: { fontWeight: 700 },
  off: { fontWeight: 600 },
})
