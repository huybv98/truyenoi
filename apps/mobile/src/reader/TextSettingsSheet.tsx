import { FONT_CHOICES, LINE_HEIGHT_CHOICES, RBG, clampFontSize } from '@truyenoi/api/reader-settings'
import type { TextSettings } from '@truyenoi/api/types'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Segmented } from '@/ui/Segmented'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'

const LINES = LINE_HEIGHT_CHOICES.map(({ value, label }) => ({ value: String(value), label }))
const BACKGROUNDS = Object.entries(RBG) as [TextSettings['bg'], (typeof RBG)[TextSettings['bg']]][]

/** "Chữ và màu". The width of the column is for wide screens only, so it is not offered here. */
export function TextSettingsSheet({ open, onClose, settings, onChange }: { open: boolean; onClose: () => void; settings: TextSettings; onChange: (patch: Partial<TextSettings>) => void }) {
  const { c } = useTheme()
  const { fontSize } = settings
  const step = (by: 1 | -1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={by > 0 ? 'Tăng cỡ chữ' : 'Giảm cỡ chữ'}
      onPress={() => onChange({ fontSize: clampFontSize(fontSize + by) })}
      style={[styles.step, { borderColor: c.bd }]}
    >
      <Text style={styles.stepText}>{by > 0 ? 'A+' : 'A−'}</Text>
    </Pressable>
  )
  return (
    <Sheet open={open} title="Chữ và màu" onClose={onClose}>
      <Row label="Cỡ chữ">
        <View style={styles.steps}>
          {step(-1)}
          <Text accessibilityLiveRegion="polite" style={styles.size}>{fontSize}</Text>
          {step(1)}
        </View>
      </Row>
      <Row label="Phông">
        <View style={styles.choices}><Segmented label="Phông" options={FONT_CHOICES} value={settings.font} onChange={(font) => onChange({ font })} /></View>
      </Row>
      <Row label="Giãn dòng">
        <View style={styles.choices}>
          <Segmented
            label="Giãn dòng" options={LINES} value={String(settings.lineHeight)}
            onChange={(value) => onChange({ lineHeight: LINE_HEIGHT_CHOICES.find((choice) => String(choice.value) === value)?.value })}
          />
        </View>
      </Row>
      <Row label="Màu nền">
        <View role="group" accessibilityLabel="Màu nền" style={styles.colours}>
          {BACKGROUNDS.map(([value, { bg, name }]) => {
            const selected = settings.bg === value
            return (
              <Pressable
                key={value} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected }} onPress={() => onChange({ bg: value })}
                style={[styles.colour, { backgroundColor: bg, borderColor: c.bd }, selected && { borderWidth: 2, borderColor: c.ac }]}
              />
            )
          })}
        </View>
      </Row>
    </Sheet>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <View style={styles.row}><Text style={FONT_SIZE.sm}>{label}</Text>{children}</View>
}

const styles = StyleSheet.create({
  // Wraps when large system text leaves no room beside the label.
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 8, paddingVertical: 8 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: RADIUS.lg },
  stepText: { fontWeight: 600 },
  size: { minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
  choices: { flexGrow: 1, maxWidth: 260 },
  colours: { flexDirection: 'row', gap: 8 },
  colour: { width: 44, height: 44, borderWidth: 1, borderRadius: 22 },
})
