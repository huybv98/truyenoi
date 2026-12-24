import { useEffect, useState, type ComponentProps } from 'react'
import { AccessibilityInfo, StyleSheet, TextInput, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT, FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Text } from './Text'

type Props = ComponentProps<typeof TextInput> & { label: string; error?: string | null }

export function Input({ label, error, style, onFocus, onBlur, ...props }: Props) {
  const { c, shadow } = useTheme()
  const [focused, setFocused] = useState(false)
  useEffect(() => { if (error) AccessibilityInfo.announceForAccessibility(error) }, [error])

  return (
    <View style={styles.field}>
      <Text style={[FONT_SIZE.sm, styles.label]}>{label}</Text>
      {/* The box is a View: Android resets a TextInput's own padding when its shadow or outline changes. */}
      <View
        style={[
          styles.box,
          { backgroundColor: c.sf, borderColor: error ? c.destructive : c.line, outlineColor: c.ac, ...shadow(1) },
          focused && styles.focused,
          props.editable === false && styles.off,
        ]}
      >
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
          style={[styles.input, { color: c.fg }, props.multiline && styles.multiline, style]}
        />
      </View>
      {error ? <Text style={[FONT_SIZE.sm, { color: c.destructive }]}>{error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontWeight: 500 },
  box: { borderWidth: 1, borderRadius: RADIUS.lg },
  input: { minHeight: 44, paddingHorizontal: 13, paddingVertical: 8, fontFamily: FONT.ui, fontSize: FONT_SIZE.base.fontSize },
  focused: { outlineWidth: 2, outlineOffset: -1 },
  multiline: { textAlignVertical: 'top' },
  off: { opacity: 0.5 },
})
