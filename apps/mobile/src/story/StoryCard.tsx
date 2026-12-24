import type { StorySummary } from '@truyenoi/api/types'
import { HeadphonesIcon } from 'phosphor-react-native/src/icons/Headphones'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Skeleton } from '@/ui/Skeleton'
import { Text, useTextScale } from '@/ui/Text'
import { Cover } from './Cover'

/**
 * `meta` is one line of text; `extra` stands below the link and takes no touches.
 * `audioIcon` is off on the "Đang đọc" cards, which show only cover, title, progress text and bar.
 */
export function StoryCard({ story, href, meta, extra, audioIcon = true }: { story: StorySummary; href: string; meta?: ReactNode; extra?: ReactNode; audioIcon?: boolean }) {
  const { c } = useTheme()
  const scale = useTextScale()
  return (
    <View>
      <Pressable accessibilityRole="link" onPress={() => openHref(href)}>
        <Cover src={story.coverUrl} adult={story.adult} />
        {/* Room for two lines, so what follows lines up across a row. */}
        <View style={[styles.titleBox, { minHeight: 36 * scale }]}>
          <Text numberOfLines={2} style={styles.title}>{story.title}</Text>
        </View>
        {meta && (
          <View style={styles.meta}>
            {audioIcon && story.hasAudio && <AudioIcon />}
            <Text numberOfLines={1} style={[FONT_SIZE.xs, styles.metaText, { color: c.mu }]}>{meta}</Text>
          </View>
        )}
      </Pressable>
      {extra && <View pointerEvents="none">{extra}</View>}
    </View>
  )
}

export function AudioIcon() {
  const { c } = useTheme()
  return <View role="img" accessibilityLabel="Có audio"><HeadphonesIcon size={12} color={c.ac} /></View>
}

export function StoryCardSkeleton() {
  return (
    <View aria-hidden>
      <Skeleton style={{ aspectRatio: 3 / 4, borderRadius: RADIUS.xl }} />
      <Skeleton style={{ marginTop: 8, height: 14, width: '92%' }} />
      <Skeleton style={{ marginTop: 6, height: 12, width: '66%' }} />
    </View>
  )
}

const styles = StyleSheet.create({
  titleBox: { marginTop: 8 },
  title: { fontSize: FONT_SIZE.body.fontSize, lineHeight: 18, fontWeight: 700 },
  meta: { marginTop: 2, flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { flexShrink: 1 },
})
