import { useContext } from 'react'
import { Text as NativeText, StyleSheet, unstable_TextAncestorContext as TextAncestorContext, useWindowDimensions, type TextProps, type TextStyle } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT, FONT_SIZE } from '@/theme/tokens'

/** How much text grows with the phone's setting, at most 1.3 times. For boxes that keep room for a number of lines. */
export const useTextScale = (): number => Math.min(useWindowDimensions().fontScale, 1.3)

/** Lines for what has one line at the usual size, in a box that can grow: large system text gets a second one. */
export const useRowLines = (): number => (useTextScale() > 1 ? 2 : 1)

/** The only text component. Defaults to 16/24 in the interface font; `fontWeight` picks the font file. */
export function Text({ style, allowFontScaling = true, ...props }: Omit<TextProps, 'maxFontSizeMultiplier'>) {
  const { c } = useTheme()
  const scale = useTextScale()
  // Text inside text inherits, as on the web; defaults here would reset the colour and size of the outer one.
  const nested = useContext(TextAncestorContext)
  const own = StyleSheet.flatten(style) ?? {}
  // A size of its own must not get the default line height, which would cut tall letters.
  const size = nested || own.fontSize !== undefined ? own : { ...FONT_SIZE.base, ...own }
  return (
    <NativeText
      {...props}
      // Scaled here: on Android maxFontSizeMultiplier limits the letters but not the line height.
      allowFontScaling={false}
      style={[!nested && { color: c.fg, fontFamily: FONT.ui }, style, scaled(size, allowFontScaling ? scale : 1), !nested && accentRoom(own)]}
    />
  )
}

function scaled({ fontSize, lineHeight, letterSpacing }: TextStyle, by: number): TextStyle {
  return {
    ...(fontSize !== undefined && { fontSize: fontSize * by }),
    ...(lineHeight !== undefined && { lineHeight: lineHeight * by }),
    ...(letterSpacing !== undefined && { letterSpacing: letterSpacing * by }),
  }
}

/**
 * "Ẩ" and "Ổ" rise above the font's ascent, and the dot of "ệ" can hang below a tight line. Android cuts what lies outside
 * the view, so "Ẩn" would read "Ấn": padding makes the room and the margin takes it back, so the layout stays the same. As
 * much below as above: a row that wraps centres its children without their margins, and would put the text too low.
 */
function accentRoom(own: TextStyle) {
  const room = (side: 'Top' | 'Bottom') => {
    const padding = own[`padding${side}`] ?? own.paddingVertical ?? own.padding ?? 0
    const margin = own[`margin${side}`] ?? own.marginVertical ?? own.margin ?? 0
    return typeof padding === 'number' && typeof margin === 'number' && { [`padding${side}`]: padding + 8, [`margin${side}`]: margin - 8 }
  }
  return { ...room('Top'), ...room('Bottom') }
}
