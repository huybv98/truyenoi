import { timeAgo } from '@truyenoi/api/format'
import type { Review } from '@truyenoi/api/types'
import { StarIcon } from 'phosphor-react-native/src/icons/Star'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Avatar } from '@/ui/Avatar'
import { Skeleton } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'

/** `actions` is the row under the text: what the person can do with this review. */
export function ReviewItem({ review, now, actions }: { review: Review; now: Date; actions?: ReactNode }) {
  const { c } = useTheme()
  return (
    <View testID="review" style={styles.item}>
      <Avatar name={review.user.name} url={review.user.avatarUrl} size={34} />
      <View style={styles.body}>
        <View style={styles.head}>
          <Text style={styles.name}>{review.user.name}</Text>
          <Stars value={review.stars} />
          <Text style={[FONT_SIZE.body, { color: c.mu }]}>· {timeAgo(review.updatedAt, now)} trước</Text>
        </View>
        {review.body !== '' && <Text style={styles.text}>{review.body}</Text>}
        {actions && <View style={styles.actions}>{actions}</View>}
      </View>
    </View>
  )
}

function Stars({ value }: { value: number }) {
  const { c } = useTheme()
  return (
    <View accessible role="img" accessibilityLabel={`${value} sao`} style={styles.stars}>
      {[1, 2, 3, 4, 5].map((n) => <StarIcon key={n} size={13} weight={n <= value ? 'fill' : 'regular'} color={c.ac} />)}
    </View>
  )
}

export function ReviewSkeleton() {
  return (
    <View aria-hidden style={styles.item}>
      <Skeleton style={{ width: 34, height: 34, borderRadius: 17 }} />
      <View style={styles.bones}>
        <Skeleton style={{ height: 12, width: '33%' }} />
        <Skeleton style={{ height: 12 }} />
        <Skeleton style={{ height: 12, width: '66%' }} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: 10, paddingVertical: 14 },
  body: { flex: 1 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 },
  name: { flexShrink: 1, fontWeight: 700 },
  stars: { flexDirection: 'row' },
  text: { marginTop: 2 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  bones: { flex: 1, gap: 8, paddingTop: 4 },
})
