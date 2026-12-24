import { Image } from 'expo-image'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { imageUrl } from '@/api/url'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'

/** 3:4, as wide as its parent unless `style` says otherwise. The picture is decorative: the title stands beside it. */
export function Cover({ src, adult = false, radius = RADIUS.xl, style }: { src: string; adult?: boolean; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { c, shadow } = useTheme()
  return (
    <View style={[styles.box, { borderRadius: radius, backgroundColor: c.sf2, ...shadow(2) }, style]}>
      <Image aria-hidden source={imageUrl(src)} recyclingKey={src} contentFit="cover" style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
      {adult && (
        <View style={[styles.adult, { backgroundColor: c.adult, ...shadow(1) }]}>
          <Text style={[styles.adultText, { color: c['adult-fg'] }]}>18+</Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { aspectRatio: 3 / 4 },
  adult: { position: 'absolute', top: 6, left: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: RADIUS.md },
  adultText: { fontSize: FONT_SIZE['2xs'].fontSize, lineHeight: 12, fontWeight: 700 },
})
