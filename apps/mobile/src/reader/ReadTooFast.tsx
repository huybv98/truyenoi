import { READ_TOO_FAST, READ_TOO_FAST_WHY } from '@truyenoi/api/reader'
import { HourglassIcon } from 'phosphor-react-native/src/icons/Hourglass'
import { StyleSheet, View } from 'react-native'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'

/** In the place of a chapter that the limit against scraping holds back. */
export function ReadTooFast({ slug }: { slug: string }) {
  const { c } = useTheme()
  return (
    <View style={styles.page}>
      <HourglassIcon size={40} color={c.mu} />
      <Text accessibilityRole="header" style={[FONT_SIZE.xl, styles.title]}>{READ_TOO_FAST}</Text>
      <Text style={[FONT_SIZE.body, styles.why, { color: c.mu }]}>{READ_TOO_FAST_WHY}</Text>
      <Button onPress={() => openHref(`/truyen/${slug}`, 'dismissTo')} style={styles.back}>Về trang truyện</Button>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: GUTTER },
  title: { maxWidth: 384, marginTop: 12, fontWeight: 800, textAlign: 'center' },
  why: { maxWidth: 384, marginTop: 8, textAlign: 'center' },
  back: { marginTop: 20 },
})
