import { ACCENTS, THEME_CHOICES, type Accent } from '@truyenoi/api/theme'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Segmented } from '@/ui/Segmented'
import { Text } from '@/ui/Text'
import { Panel } from './Panel'

export function ThemePanel() {
  const { c, shadow, pref, setPref, accent, setAccent } = useTheme()
  const label = [FONT_SIZE.xs, { color: c.mu }]
  return (
    <Panel title="Giao diện">
      <Text style={[label, styles.mode]}>Chế độ</Text>
      <Segmented label="Chế độ" options={THEME_CHOICES} value={pref} onChange={setPref} />
      <Text style={[label, styles.accent]}>Màu nhấn</Text>
      <View role="group" accessibilityLabel="Màu nhấn" style={styles.accents}>
        {(Object.keys(ACCENTS) as Accent[]).map((key) => {
          const selected = key === accent
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setAccent(key)}
              style={[styles.choice, selected ? { backgroundColor: c.acs } : { backgroundColor: c.sf, borderColor: c.line, ...shadow(1) }]}
            >
              {/* The colour it stands for, not the one in use. */}
              <View aria-hidden style={[styles.swatch, { backgroundColor: ACCENTS[key].acb }]} />
              <Text style={[FONT_SIZE.body, { color: selected ? c.ac : c.mu }, selected && styles.on]}>{ACCENTS[key].label}</Text>
            </Pressable>
          )
        })}
      </View>
    </Panel>
  )
}

const styles = StyleSheet.create({
  mode: { marginTop: 12, marginBottom: 6 },
  accent: { marginTop: 16, marginBottom: 6 },
  accents: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: 'transparent', borderRadius: 999 },
  swatch: { width: 16, height: 16, borderRadius: 8 },
  on: { fontWeight: 600 },
})
