import type { Icon } from 'phosphor-react-native'
import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Text } from './Text'

type Props = {
  variant?: 'default' | 'outline' | 'ghost' | 'destructive' | 'link'
  /** Shows a spinner and blocks presses while the action runs. */
  busy?: boolean
  disabled?: boolean
  onPress: () => void
  style?: StyleProp<ViewStyle>
} & (
  | { children: string; size?: 'default' | 'sm' | 'lg'; icon?: Icon; accessibilityLabel?: string }
  | { children?: undefined; size: 'icon'; icon: Icon; accessibilityLabel: string }
)

export function Button({ variant = 'default', size = 'default', busy = false, disabled = false, icon: IconCmp, children, onPress, style, accessibilityLabel }: Props) {
  const { c, dark, shadow } = useTheme()
  const reduced = useReducedMotion()
  const off = busy || disabled
  const look = {
    default: { box: { backgroundColor: c.acb, ...shadow('btn') }, color: c['primary-foreground'] },
    outline: { box: { backgroundColor: c.sf, borderColor: c.bd }, color: c.fg },
    ghost: { box: {}, color: c.fg },
    destructive: { box: { backgroundColor: `${c.destructive}${dark ? '33' : '1a'}` }, color: c.destructive },
    link: { box: {}, color: c.ac },
  }[variant]

  return (
    <Pressable
      accessibilityRole="button"
      // Android replaces a missing label by the word "busy" alone.
      accessibilityLabel={accessibilityLabel ?? children}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles[size], look.box, off && styles.off, pressed && !reduced && styles.pressed, style]}
    >
      {busy ? <ActivityIndicator size={16} color={look.color} /> : IconCmp && <IconCmp size={16} color={look.color} />}
      {children !== undefined && <Text style={[size === 'sm' ? FONT_SIZE.body : FONT_SIZE.sm, styles.label, { color: look.color }]}>{children}</Text>}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  // minHeight, not height: large system text must not be cut.
  default: { minHeight: 44, gap: 6, paddingHorizontal: 16, borderRadius: RADIUS.lg },
  sm: { minHeight: 44, gap: 4, paddingHorizontal: 12, borderRadius: RADIUS.md },
  lg: { minHeight: 48, gap: 8, paddingHorizontal: 20, borderRadius: RADIUS.lg },
  icon: { width: 44, height: 44, borderRadius: RADIUS.md },
  label: { fontWeight: 700, flexShrink: 1, textAlign: 'center' },
  off: { opacity: 0.5 },
  pressed: { transform: [{ scale: 0.97 }] },
})
