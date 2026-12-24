import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { railCardWidth } from '@/story/Rail'
import { StoryCardSkeleton } from '@/story/StoryCard'
import { GUTTER, RADIUS } from '@/theme/tokens'
import { Skeleton } from '@/ui/Skeleton'
import { QuickLinks } from './QuickLinks'

/** Same footprint as the top of the home screen. The quick links need no data, so they work already. */
export function HomeSkeleton({ onOpenGenres }: { onOpenGenres: () => void }) {
  const width = railCardWidth(useWindowDimensions().width)
  return (
    <View style={styles.page}>
      <View accessible accessibilityLabel="Đang tải"><Skeleton style={styles.hero} /></View>
      <QuickLinks onOpenGenres={onOpenGenres} />
      {['a', 'b'].map((section) => (
        <View key={section} aria-hidden>
          <Skeleton style={styles.title} />
          <View style={styles.rail}>
            {[1, 2, 3].map((card) => <View key={card} style={{ width }}><StoryCardSkeleton /></View>)}
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  hero: { marginTop: 16, marginHorizontal: GUTTER, aspectRatio: 16 / 9, borderRadius: RADIUS['3xl'] },
  title: { width: 140, height: 28, marginTop: 24, marginBottom: 12, marginHorizontal: GUTTER },
  rail: { flexDirection: 'row', gap: 16, paddingHorizontal: GUTTER },
})
