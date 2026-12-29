import { formatCount } from '@truyenoi/api/format'
import { genreTone } from '@truyenoi/api/genre-tone'
import type { StoryDetail } from '@truyenoi/api/types'
import type { Icon } from 'phosphor-react-native'
import { BookIcon } from 'phosphor-react-native/src/icons/Book'
import { EyeIcon } from 'phosphor-react-native/src/icons/Eye'
import { StarIcon } from 'phosphor-react-native/src/icons/Star'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { CopyrightClaim } from './CopyrightClaimSheet'
import { ReadMore } from './ReadMore'
import { ReviewSection } from './ReviewSection'
import { StoryReport } from './StoryReportSheet'

export function InfoTab({ story, now }: { story: StoryDetail; now: Date }) {
  const { c } = useTheme()
  return (
    <View style={styles.tab}>
      <View style={styles.stats}>
        <Stat icon={EyeIcon} value={formatCount(story.views)} label="Lượt đọc" />
        <Stat icon={StarIcon} value={story.ratingCount ? story.rating.toFixed(1) : 'Chưa có'} label="Đánh giá" />
        <Stat icon={BookIcon} value={String(story.chapterCount)} label="Chương" />
      </View>
      <View style={styles.facts}>
        <Fact label="Tác giả">
          <Pressable accessibilityRole="link" onPress={() => openHref(`/kham-pha?author=${encodeURIComponent(story.author.name)}`)} style={styles.author}>
            <Text style={[styles.authorName, { color: c.ac }]}>{story.author.name}</Text>
          </Pressable>
        </Fact>
        {story.genres.length > 0 && (
          <Fact label="Thể loại">
            {story.genres.map((g) => {
              const tone = genreTone(g.slug)
              return (
                <Pressable key={g.slug} accessibilityRole="link" onPress={() => openHref(`/kham-pha?genres=${g.slug}`)} style={[styles.chip, { backgroundColor: c[`g${tone}-bg`] }]}>
                  <Text style={[FONT_SIZE.xs, styles.genre, { color: c[`g${tone}-fg`] }]}>{g.name}</Text>
                </Pressable>
              )
            })}
          </Fact>
        )}
        {story.tags.length > 0 && (
          <Fact label="Tag">
            {story.tags.map((t) => (
              <Pressable key={t.slug} accessibilityRole="link" onPress={() => openHref(`/kham-pha?tag=${t.slug}`)} style={[styles.chip, { borderColor: c.line }]}>
                <Text style={[FONT_SIZE.xs, { color: c.mu }]}>#{t.name}</Text>
              </Pressable>
            ))}
          </Fact>
        )}
      </View>
      <ReadMore text={story.description} />
      <ReviewSection story={story} now={now} />
      <View style={[styles.reports, { borderColor: c.line }]}>
        {!story.viewer?.isOwner && <StoryReport slug={story.slug} />}
        <CopyrightClaim slug={story.slug} />
      </View>
    </View>
  )
}

function Stat({ icon: IconCmp, value, label }: { icon: Icon; value: string; label: string }) {
  const { c, shadow } = useTheme()
  return (
    <View accessible style={[styles.stat, { backgroundColor: c.sf, borderColor: c.line, ...shadow(3) }]}>
      <View aria-hidden style={[styles.statIcon, { backgroundColor: c.acs }]}><IconCmp size={17} color={c.ac} /></View>
      <Text style={styles.value}>{value}</Text>
      <Text style={[FONT_SIZE.xs, { color: c.mu }]}>{label}</Text>
    </View>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  const { c } = useTheme()
  return (
    <View style={styles.fact}>
      <Text style={[FONT_SIZE.body, styles.factLabel, { color: c.mu }]}>{label}</Text>
      <View style={styles.values}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  tab: { paddingTop: 16 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 12, borderWidth: 1, borderRadius: RADIUS['2xl'] },
  statIcon: { width: 34, height: 34, marginBottom: 6, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.lg },
  value: { fontSize: FONT_SIZE.lg.fontSize, lineHeight: 22.5, fontWeight: 700, fontVariant: ['tabular-nums'], textAlign: 'center' },
  facts: { marginTop: 14 },
  fact: { flexDirection: 'row', gap: 12 },
  // On one line with the first value beside it, which is in the middle of 44.
  factLabel: { width: 64, marginTop: 12 },
  values: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  author: { minHeight: 44, justifyContent: 'center' },
  authorName: { fontWeight: 600 },
  chip: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderColor: 'transparent', borderRadius: 999 },
  genre: { fontWeight: 600 },
  reports: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, marginTop: 16, paddingTop: 8, borderTopWidth: 1 },
})
