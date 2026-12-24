import { XIcon } from 'phosphor-react-native/src/icons/X'
import { Pressable, StyleSheet } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Text } from './Text'

/** `removable` adds a close icon; the whole chip stays one button. */
export function Chip({ selected, removable, onPress, children }: { selected?: boolean; removable?: boolean; onPress: () => void; children: string }) {
  const { c, shadow } = useTheme()
  const reduced = useReducedMotion()
  const color = selected ? c.ac : c.mu
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={removable ? `Bỏ ${children}` : undefined}
      // One to take away is not a choice that is on or off; there `selected` is only the look.
      accessibilityState={{ selected: removable ? undefined : selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected ? { backgroundColor: c.acs } : { backgroundColor: c.sf, borderColor: c.line, ...shadow(1) },
        pressed && !reduced && styles.pressed,
      ]}
    >
      <Text style={[FONT_SIZE.body, styles.label, { color }]}>{children}</Text>
      {removable && <XIcon size={12} color={color} />}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: 'transparent' },
  label: { flexShrink: 1, fontWeight: 600 },
  pressed: { transform: [{ scale: 0.96 }] },
})
