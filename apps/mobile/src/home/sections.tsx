import { TYPE_LABEL } from '@truyenoi/api/story-filters'
import { listHref } from '@truyenoi/api/story-query'
import type { HomeFeed, StorySummary } from '@truyenoi/api/types'
import type { ReactElement } from 'react'
import { StyleSheet, View } from 'react-native'
import { HeroCarousel } from '@/story/HeroCarousel'
import { Rail } from '@/story/Rail'
import { AudioIcon, StoryCard } from '@/story/StoryCard'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER } from '@/theme/tokens'
import { Text, useTextScale } from '@/ui/Text'
import { QuickLinks } from './QuickLinks'
import { RecentComments } from './RecentComments'

export interface Section { key: string; title?: string; href?: string; body(visible: boolean): ReactElement }

/** The blocks of the home screen in the web's order, without the empty ones. */
export function homeSections(feed: HomeFeed, now: Date, onOpenGenres: () => void): Section[] {
  const rail = (key: string, title: string, href: string, stories: StorySummary[], card: (s: StorySummary) => ReactElement) =>
    stories.length > 0 && { key, title, href, body: (visible: boolean) => <Rail data={stories} keyOf={(s) => s.id} renderItem={card} visible={visible} /> }
  const { hero, continueReading, updated, recentComments } = feed
  return [
    hero.length > 0 && { key: 'hero', body: (visible: boolean) => <HeroCarousel stories={hero} visible={visible} /> },
    { key: 'links', body: () => <QuickLinks onOpenGenres={onOpenGenres} /> },
    continueReading.length > 0 && {
      key: 'reading', title: 'Đang đọc', href: '/tu-truyen',
      body: (visible: boolean) => <Rail data={continueReading} keyOf={(r) => r.story.id} renderItem={(r) => <ReadingCard {...r} />} visible={visible} />,
    },
    rail('picks', 'BTV đề cử', listHref('btv'), feed.editorPicks, (s) => (
      <StoryCard story={s} href={`/truyen/${s.slug}`} meta={[TYPE_LABEL[s.type], s.genres[0]?.name].filter(Boolean).join(' · ')} />
    )),
    updated.length > 0 && { key: 'updated', title: 'Mới cập nhật', href: listHref('updated'), body: () => <Grid stories={updated} /> },
    recentComments.length > 0 && {
      key: 'comments', title: 'Bình luận mới',
      body: (visible: boolean) => <RecentComments comments={recentComments} now={now} visible={visible} />,
    },
    rail('newNovels', 'Tiểu thuyết mới', listHref('novelNew'), feed.newNovels, (s) => <NewCard story={s} />),
    rail('newComics', 'Truyện tranh mới', listHref('comicNew'), feed.newComics, (s) => <NewCard story={s} />),
    rail('newAudio', 'Truyện audio mới', listHref('audioNew'), feed.newAudio, (s) => <NewCard story={s} audio />),
  ].filter((section) => section !== false)
}

function Grid({ stories }: { stories: StorySummary[] }) {
  const rows = Array.from({ length: Math.ceil(stories.length / 3) }, (_, i) => stories.slice(i * 3, i * 3 + 3))
  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].id} style={styles.gridRow}>
          {[0, 1, 2].map((i) => <View key={i} style={styles.gridCell}>{row[i] && <StoryCard story={row[i]} href={`/truyen/${row[i].slug}`} />}</View>)}
        </View>
      ))}
    </View>
  )
}

function ReadingCard({ story, readChapter }: HomeFeed['continueReading'][number]) {
  const { c } = useTheme()
  const pct = Math.min(100, (readChapter / Math.max(1, story.chapterCount)) * 100)
  return (
    <StoryCard
      story={story}
      audioIcon={false}
      href={`/truyen/${story.slug}/chuong/${readChapter}?tiep=1`}
      meta={<Text style={{ color: c.ac }}>Đang đọc Ch.{readChapter}</Text>}
      extra={
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Tiến độ ${story.title}`}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
          style={[styles.track, { backgroundColor: c.sf2 }]}
        >
          <View style={[styles.done, { width: `${pct}%`, backgroundColor: c.ac }]} />
        </View>
      }
    />
  )
}

/** "New" rails show a two-line summary; the audio rail opens stories in listen mode and skips the headphones icon. */
function NewCard({ story, audio = false }: { story: StorySummary; audio?: boolean }) {
  const { c } = useTheme()
  const scale = useTextScale()
  return (
    <StoryCard
      story={story}
      href={audio ? `/truyen/${story.slug}?mode=listen` : `/truyen/${story.slug}`}
      extra={
        // Room for two lines: cards mount while the rail moves, and a taller one would push the page down.
        <View style={[styles.summary, { minHeight: 2 * FONT_SIZE.xs.lineHeight * scale }]}>
          {!audio && story.hasAudio && <View style={styles.icon}><AudioIcon /></View>}
          <Text numberOfLines={2} style={[FONT_SIZE.xs, styles.summaryText, { color: c.mu }]}>{story.summary}</Text>
        </View>
      }
    />
  )
}

const styles = StyleSheet.create({
  grid: { gap: 16, paddingHorizontal: GUTTER },
  gridRow: { flexDirection: 'row', gap: 12 },
  gridCell: { flex: 1 },
  track: { height: 4, marginTop: 6, borderRadius: 4, overflow: 'hidden' },
  done: { height: 4, borderRadius: 4 },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 4, marginTop: 4 },
  summaryText: { flexShrink: 1 },
  icon: { marginTop: 2 },
})
