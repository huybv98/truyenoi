import type { StoryDetail } from '@truyenoi/api/types'
import { FlatList, StyleSheet, View } from 'react-native'
import { ItemMenu } from '@/comments/ItemMenu'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { ErrorState } from '@/ui/ErrorState'
import { Text } from '@/ui/Text'
import { ReviewItem, ReviewSkeleton } from './ReviewItem'
import { useReviews } from './use-reviews'

/** All reviews of a story, to read only: one's own is written and changed on the story page. */
export function ReviewList({ story }: { story: StoryDetail }) {
  const { c } = useTheme()
  const { reviews, total, now, errorUpdateCount, refetch, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = useReviews(story.slug)
  if (!reviews && errorUpdateCount > 0) return <View style={styles.failed}><ErrorState onRetry={() => void refetch()} /></View>
  return (
    <FlatList
      testID="reviews"
      data={reviews}
      keyExtractor={(review) => review.id}
      renderItem={({ item }) => <ReviewItem review={item} now={now} actions={<ItemMenu target={{ kind: 'review', id: item.id, user: item.user }} />} />}
      ListHeaderComponent={
        <View style={styles.head}>
          <Text accessibilityRole="header" style={[FONT_SIZE.xl, styles.title]}>Đánh giá ({total ?? story.ratingCount})</Text>
          <Text style={[FONT_SIZE.body, { color: c.mu }]}>{story.title}{story.rating > 0 && ` · ★ ${story.rating.toFixed(1)}`}</Text>
        </View>
      }
      ListEmptyComponent={
        !reviews ? <View accessible accessibilityLabel="Đang tải"><ReviewSkeleton /><ReviewSkeleton /><ReviewSkeleton /></View>
          // An app older than the server may be able to read none of a page.
          : hasNextPage ? undefined : <Text style={[styles.empty, { color: c.mu }]}>Chưa có đánh giá nào.</Text>
      }
      ListFooterComponent={
        <>
          {isFetchingNextPage && <><ReviewSkeleton /><ReviewSkeleton /></>}
          {hasNextPage && (
            <View style={styles.more}>
              {isFetchNextPageError && !isFetchingNextPage && <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.body, { color: c.mu }]}>Không tải thêm được.</Text>}
              <Button variant="outline" disabled={isFetchingNextPage} onPress={() => void fetchNextPage()}>
                {isFetchingNextPage ? 'Đang tải…' : isFetchNextPageError ? 'Thử lại' : 'Xem thêm đánh giá'}
              </Button>
            </View>
          )}
        </>
      }
      contentContainerStyle={styles.page}
    />
  )
}

const styles = StyleSheet.create({
  failed: { flex: 1, justifyContent: 'center', padding: GUTTER },
  page: { paddingHorizontal: GUTTER, paddingBottom: 32 },
  head: { paddingTop: 16 },
  title: { fontWeight: 800, letterSpacing: -0.5 },
  empty: { paddingVertical: 24 },
  more: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16 },
})
