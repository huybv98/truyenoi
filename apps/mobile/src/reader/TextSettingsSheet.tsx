import { FONT_CHOICES, LINE_HEIGHT_CHOICES, RBG, clampFontSize } from '@truyenoi/api/reader-settings'
import type { TextSettings } from '@truyenoi/api/types'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { RADIUS } from '@/theme/tokens'
import { Segmented } from '@/ui/Segmented'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'
import { BackgroundRow, Choices, Row } from './SettingRows'

const LINES = LINE_HEIGHT_CHOICES.map(({ value, label }) => ({ value: String(value), label }))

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
        <Choices><Segmented label="Phông" options={FONT_CHOICES} value={settings.font} onChange={(font) => onChange({ font })} /></Choices>
      </Row>
      <Row label="Giãn dòng">
        <Choices>
          <Segmented
            label="Giãn dòng" options={LINES} value={String(settings.lineHeight)}
            onChange={(value) => onChange({ lineHeight: LINE_HEIGHT_CHOICES.find((choice) => String(choice.value) === value)?.value })}
          />
        </Choices>
      </Row>
      <BackgroundRow colours={RBG} value={settings.bg} onChange={(bg) => onChange({ bg })} />
    </Sheet>
  )
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: RADIUS.lg },
  stepText: { fontWeight: 600 },
  size: { minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
})
