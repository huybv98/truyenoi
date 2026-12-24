import { useContext } from 'react'
import { Text as NativeText, StyleSheet, unstable_TextAncestorContext as TextAncestorContext, type TextProps, type TextStyle } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT, FONT_SIZE } from '@/theme/tokens'

/** The only text component. Defaults to 16/24 in the interface font; `fontWeight` picks the font file. */
export function Text({ style, ...props }: TextProps) {
  const { c } = useTheme()
  // Text inside text inherits, as on the web; defaults here would reset the colour and size of the outer one.
  const nested = useContext(TextAncestorContext)
  // A size of its own must not get the default line height, which would cut tall letters.
  const own = StyleSheet.flatten(style) ?? {}
  const sized = own.fontSize !== undefined
  return (
    <NativeText
      maxFontSizeMultiplier={1.3}
      {...props}
      style={nested ? style : [{ color: c.fg, fontFamily: FONT.ui }, !sized && FONT_SIZE.base, style, accentRoom(own)]}
    />
  )
}

/**
 * "Ẩ" and "Ổ" rise above the font's ascent. Android cuts what lies outside the view, so "Ẩn" would read "Ấn":
 * padding makes the room and the margin takes it back, so the layout stays the same.
 */
function accentRoom(own: TextStyle) {
  const padding = own.paddingTop ?? own.paddingVertical ?? own.padding ?? 0
  const margin = own.marginTop ?? own.marginVertical ?? own.margin ?? 0
  return typeof padding === 'number' && typeof margin === 'number' && { paddingTop: padding + 8, marginTop: margin - 8 }
}
