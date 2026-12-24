import { timeAgo } from '@truyenoi/api/format'
import type { RecentComment } from '@truyenoi/api/types'
import { Image } from 'expo-image'
import { Pressable, StyleSheet, View } from 'react-native'
import { imageUrl } from '@/api/url'
import { openHref } from '@/nav/href'
import { Rail } from '@/story/Rail'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Avatar } from '@/ui/Avatar'
import { Text, useTextScale } from '@/ui/Text'

export function RecentComments({ comments, now, visible }: { comments: RecentComment[]; now: Date; visible: boolean }) {
  return <Rail variant="comments" data={comments} keyOf={(comment) => comment.id} renderItem={(comment) => <Card comment={comment} now={now} />} visible={visible} />
}

function Card({ comment: { userName, body, createdAt, story, chapterN }, now }: { comment: RecentComment; now: Date }) {
  const { c, shadow } = useTheme()
  const scale = useTextScale()
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => openHref(`/truyen/${story.slug}/binh-luan`)}
      style={[styles.card, { backgroundColor: c.sf, borderColor: c.line, ...shadow(3) }]}
    >
      <View style={styles.line}>
        <Avatar name={userName} url={null} size={26} />
        <Text numberOfLines={1} style={[FONT_SIZE.body, styles.name]}>{userName}</Text>
        <Text style={[FONT_SIZE.xs, { color: c.mu }]}>{timeAgo(createdAt, now)}</Text>
      </View>
      {/* Room for two lines: cards mount while the rail moves, and a taller one would push the page down. */}
      <View style={{ minHeight: 36 * scale }}><Text numberOfLines={2} style={styles.body}>{body}</Text></View>
      <View style={styles.line}>
        <Image aria-hidden source={imageUrl(story.coverUrl)} contentFit="cover" style={styles.cover} />
        <Text numberOfLines={1} style={[FONT_SIZE.xs, styles.story, { color: c.mu }]}>{story.title}</Text>
        {chapterN !== null && <View style={[styles.chapter, { backgroundColor: c.acs }]}><Text style={[FONT_SIZE['2xs'], styles.chapterText, { color: c.ac }]}>Chương {chapterN}</Text></View>}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { gap: 8, padding: 12, borderWidth: 1, borderRadius: RADIUS['2xl'] },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontWeight: 700 },
  body: { fontSize: FONT_SIZE.body.fontSize, lineHeight: 18 },
  cover: { width: 22, height: 29, borderRadius: RADIUS.sm },
  story: { flex: 1 },
  chapter: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: RADIUS.sm },
  chapterText: { fontWeight: 600 },
})
