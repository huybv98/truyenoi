import type { Icon } from 'phosphor-react-native'
import { useEffect, useState, type ComponentProps } from 'react'
import { AccessibilityInfo, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT, FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Text } from './Text'

type Props = ComponentProps<typeof TextInput> & {
  label: string
  /** Only read out: what stands around the field says to the eye what it is for. */
  labelHidden?: boolean
  error?: string | null
  icon?: Icon
  boxStyle?: StyleProp<ViewStyle>
}

export function Input({ label, labelHidden, error, icon: IconCmp, boxStyle, style, onFocus, onBlur, ...props }: Props) {
  const { c, shadow } = useTheme()
  const [focused, setFocused] = useState(false)
  useEffect(() => { if (error) AccessibilityInfo.announceForAccessibility(error) }, [error])

  return (
    <View style={styles.field}>
      {!labelHidden && <Text style={[FONT_SIZE.sm, styles.label]}>{label}</Text>}
      {/* The box is a View: Android resets a TextInput's own padding when its shadow or outline changes. */}
      <View
        style={[
          styles.box,
          { backgroundColor: c.sf, borderColor: error ? c.destructive : c.line, outlineColor: c.ac, ...shadow(1) },
          IconCmp && styles.withIcon,
          boxStyle,
          focused && styles.focused,
          props.editable === false && styles.off,
        ]}
      >
        {IconCmp && <IconCmp size={16} color={c.mu} />}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? undefined}
          maxFontSizeMultiplier={1.3}
          placeholderTextColor={c.mu}
          selectionColor={c.ac}
          cursorColor={c.ac}
          {...props}
          onFocus={(e) => { setFocused(true); onFocus?.(e) }}
          onBlur={(e) => { setFocused(false); onBlur?.(e) }}
          style={[styles.input, { color: c.fg }, IconCmp && styles.besideIcon, props.multiline && styles.multiline, style]}
        />
      </View>
      {error ? <Text style={[FONT_SIZE.sm, { color: c.destructive }]}>{error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  // flexShrink: in a place that is too low (above the keyboard) the field gives way, not what stands around it.
  field: { gap: 6, flexShrink: 1 },
  label: { fontWeight: 500 },
  box: { flexShrink: 1, borderWidth: 1, borderRadius: RADIUS.lg },
  input: { flexShrink: 1, minHeight: 44, paddingHorizontal: 13, paddingVertical: 8, fontFamily: FONT.ui, fontSize: FONT_SIZE.base.fontSize },
  withIcon: { flexDirection: 'row', alignItems: 'center', paddingLeft: 13 },
  besideIcon: { flex: 1, paddingLeft: 8 },
  focused: { outlineWidth: 2, outlineOffset: -1 },
  multiline: { textAlignVertical: 'top' },
  off: { opacity: 0.5 },
})
