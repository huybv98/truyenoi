import { formatCount, timeAgo } from '@truyenoi/api/format'
import { STATUS_LABEL, TYPE_LABEL } from '@truyenoi/api/story-filters'
import type { Period, SortKey, StorySummary } from '@truyenoi/api/types'
import { Pressable, StyleSheet, View } from 'react-native'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Skeleton } from '@/ui/Skeleton'
import { Text, useRowLines } from '@/ui/Text'
import { Cover } from './Cover'
import { GenreTags } from './GenreTags'

// The windows slide (today and the 6 or 29 days before), so "7 ngày qua" is truer than "tuần này".
const PERIOD = { day: 'hôm nay', week: '7 ngày qua', month: '30 ngày qua' } as const

function metaText(s: StorySummary, kind: SortKey, period: Period | undefined, now: Date): string {
  switch (kind) {
    case 'views': return period && s.periodViews !== undefined ? `${formatCount(s.periodViews)} lượt đọc ${PERIOD[period]}` : `${formatCount(s.views)} lượt đọc`
    case 'rating': return s.ratingCount ? `★ ${s.rating.toFixed(1)}` : 'Chưa có đánh giá'
    case 'newest': return new Date(s.createdAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    case 'updated': return `${timeAgo(s.updatedAt, now)} trước`
  }
}

/** A row of a list; `metaKind` is what the list is sorted by, and decides what the last line says. */
export function StoryListItem({ story, metaKind, period, now, audio = false }: { story: StorySummary; metaKind: SortKey; period?: Period; now: Date; audio?: boolean }) {
  const { c, shadow } = useTheme()
  const lines = useRowLines()
  const mu = { color: c.mu }
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => openHref(audio ? `/truyen/${story.slug}?mode=listen` : `/truyen/${story.slug}`)}
      style={[styles.row, { backgroundColor: c.sf, borderColor: c.line, ...shadow(3) }]}
    >
      <Cover src={story.coverUrl} adult={story.adult} radius={RADIUS.md} style={styles.cover} />
      <View style={styles.body}>
        <Text numberOfLines={lines} style={styles.title}>{story.title}</Text>
        <Text numberOfLines={lines} style={[FONT_SIZE.xs, mu]}>{TYPE_LABEL[story.type]} · {story.chapterCount} chương · {STATUS_LABEL[story.status]}</Text>
        <GenreTags genres={story.genres} />
        <Text numberOfLines={2} style={[styles.summary, mu]}>{story.summary}</Text>
        <Text numberOfLines={lines} style={[FONT_SIZE.xs, mu]}>{story.author.name} · {metaText(story, metaKind, period, now)}</Text>
      </View>
    </Pressable>
  )
}

export function StoryRowSkeleton() {
  const { c, shadow } = useTheme()
  return (
    <View aria-hidden style={[styles.row, { backgroundColor: c.sf, borderColor: c.line, ...shadow(3) }]}>
      <Skeleton style={[styles.cover, { borderRadius: RADIUS.md }]} />
      <View style={styles.bones}>
        <Skeleton style={{ height: 16, width: '75%' }} />
        <Skeleton style={{ height: 12, width: '50%' }} />
        <Skeleton style={{ height: 12 }} />
        <Skeleton style={{ height: 12, width: '83%' }} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, padding: 12, borderWidth: 1, borderRadius: RADIUS['2xl'] },
  cover: { width: 96, height: 128 },
  // As high as the cover, but not fixed: large system text must not be cut.
  body: { flex: 1, minHeight: 128, justifyContent: 'space-between', gap: 4 },
  bones: { flex: 1, gap: 8, paddingTop: 4 },
  title: { fontSize: FONT_SIZE.base.fontSize, lineHeight: 22, fontWeight: 700 },
  summary: { flexGrow: 1, fontSize: FONT_SIZE.body.fontSize, lineHeight: 19 },
})
