import { StyleSheet, View } from 'react-native'
import Svg, { Path, Rect } from 'react-native-svg'
import { useTheme } from '@/theme/ThemeProvider'
import { TOKENS } from '@/theme/tokens'
import { Text } from './Text'

/** The icon above the name, as on the web's sign-in card. The icon keeps its colours in dark mode (public/brand/truyenoi-icon.svg). */
export function Logo() {
  const { c } = useTheme()
  const { brand, sf: white } = TOKENS.light
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Truyện Ơi" style={styles.box}>
      <Svg width={80} height={80} viewBox="0 0 120 120">
        <Rect width={120} height={120} rx={28} fill={brand} />
        <Path d="M60 34 C48 26 32 26 20 30 V82 C32 78 48 78 60 86 Z" fill={white} />
        <Path d="M60 34 C72 26 88 26 100 30 V82 C88 78 72 78 60 86 Z" fill={white} opacity={0.85} />
        <Path d="M24 80 L20 100 L42 80 Z" fill={white} />
      </Svg>
      <Text style={[styles.name, { color: c['brand-text'] }]}>truyện <Text style={{ color: c.brand }}>ơi</Text></Text>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 8 },
  name: { fontSize: 36, lineHeight: 40, letterSpacing: -0.9, fontWeight: 800 },
})
