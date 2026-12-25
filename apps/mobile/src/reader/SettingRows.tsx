import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Text } from '@/ui/Text'

/** One setting of a reader: its name, and beside it how to change it. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return <View style={styles.row}><Text style={FONT_SIZE.sm}>{label}</Text>{children}</View>
}

/** Room for a Segmented in a Row. */
export function Choices({ children }: { children: ReactNode }) {
  return <View style={styles.choices}>{children}</View>
}

/** The backgrounds a reader offers, each in its own colour. */
export function BackgroundRow<K extends string>({ colours, value, onChange }: { colours: Record<K, { bg: string; name: string }>; value: K; onChange: (value: K) => void }) {
  const { c } = useTheme()
  return (
    <Row label="Màu nền">
      <View role="group" accessibilityLabel="Màu nền" style={styles.colours}>
        {(Object.entries(colours) as [K, { bg: string; name: string }][]).map(([key, { bg, name }]) => {
          const selected = value === key
          return (
            <Pressable
              key={key} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected }} onPress={() => onChange(key)}
              style={[styles.colour, { backgroundColor: bg, borderColor: c.bd }, selected && { borderWidth: 2, borderColor: c.ac }]}
            />
          )
        })}
      </View>
    </Row>
  )
}

const styles = StyleSheet.create({
  // Wraps when large system text leaves no room beside the label.
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 8, paddingVertical: 8 },
  choices: { flexGrow: 1, maxWidth: 260 },
  colours: { flexDirection: 'row', gap: 8 },
  colour: { width: 44, height: 44, borderWidth: 1, borderRadius: 22 },
})
