import { Pressable, StyleSheet } from 'react-native'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'

/** On a page whose picture did not come. `bg` and `fg` have 6 digits. */
export function RetryPage({ label, bg, fg, onPress }: { label: string; bg: string; fg: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Thử lại: ${label}`} onPress={onPress} style={[styles.button, { backgroundColor: bg, borderColor: `${fg}4d` }]}>
      <Text style={[FONT_SIZE.sm, { color: fg }]}>Thử lại</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1, borderRadius: RADIUS.lg },
})
