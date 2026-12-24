import type { HomeFeed } from '@truyenoi/api/types'
import { Image } from 'expo-image'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { imageUrl } from '@/api/url'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { AutoList } from './AutoList'

export function HeroCarousel({ stories, visible = true }: { stories: HomeFeed['hero']; visible?: boolean }) {
  const { c, shadow } = useTheme()
  const frame = useWindowDimensions().width - 2 * GUTTER
  return (
    <View role="group" accessibilityLabel="Truyện nổi bật" style={[styles.box, { backgroundColor: c.sf2, ...shadow(3) }]}>
      {/* The shadow is outside and the cut corners inside: one view cannot have both on every phone. */}
      <View style={styles.clip}>
        <AutoList
          data={stories}
          keyOf={(s) => s.id}
          frame={frame}
          width={frame}
          gap={0}
          inset={0}
          everyMs={4500}
          visible={visible}
          paged
          renderItem={(s) => (
            <Pressable accessibilityRole="link" accessibilityLabel={s.title} onPress={() => openHref(`/truyen/${s.slug}`)} style={styles.slide}>
              <Image source={imageUrl(s.bannerUrl ?? s.coverUrl)} contentFit="cover" style={StyleSheet.absoluteFill} />
              <View style={[styles.card, { maxWidth: frame - 20, backgroundColor: c.sf, ...shadow(1) }]}>
                <Text numberOfLines={1} style={[FONT_SIZE['2xs'], { color: c.mu }]}>{[s.genres[0]?.name, `${s.chapterCount} chương`].filter(Boolean).join(' · ')}</Text>
                <Text numberOfLines={1} style={styles.title}>{s.title}</Text>
              </View>
            </Pressable>
          )}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { marginTop: 16, marginHorizontal: GUTTER, borderRadius: RADIUS['3xl'] },
  clip: { borderRadius: RADIUS['3xl'], overflow: 'hidden' },
  slide: { aspectRatio: 16 / 9 },
  card: { position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS['2xl'] },
  title: { fontWeight: 800, letterSpacing: -0.4 },
})
