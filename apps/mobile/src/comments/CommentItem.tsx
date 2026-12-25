import { timeAgo } from '@truyenoi/api/format'
import type { Comment } from '@truyenoi/api/types'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Avatar } from '@/ui/Avatar'
import { Text } from '@/ui/Text'

/**
 * One comment without its replies. `actions` is the row under the text. `color` is for the end of a chapter: smaller, and in the
 * text colour of the reader, whose background is no colour of the theme.
 */
export function CommentItem({ comment, now, isReply = false, color, actions }: {
  comment: Comment; now: Date; isReply?: boolean; color?: string; actions?: ReactNode
}) {
  const { c } = useTheme()
  const small = color !== undefined && FONT_SIZE.sm
  const ink = color !== undefined && { color }
  return (
    <View testID="comment" style={[styles.item, isReply && styles.reply, color !== undefined && styles.compact]}>
      <Avatar name={comment.user.name} url={comment.user.avatarUrl} size={color === undefined ? 34 : 30} />
      <View style={styles.main}>
        <View style={styles.head}>
          <Text style={[small, styles.name, ink]}>{comment.user.name}</Text>
          <Text style={color === undefined ? [FONT_SIZE.body, { color: c.mu }] : [small, ink, styles.faint]}>· {timeAgo(comment.createdAt, now)}</Text>
          {color === undefined && comment.chapterN !== null && (
            <View style={[styles.chapter, { backgroundColor: c.acs }]}><Text style={[FONT_SIZE['2xs'], styles.chapterText, { color: c.ac }]}>Chương {comment.chapterN}</Text></View>
          )}
        </View>
        <Text testID="comment-body" style={[small, styles.body, ink]}>{comment.body}</Text>
        {actions && <View style={styles.actions}>{actions}</View>}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: 10, paddingVertical: 14 },
  reply: { paddingLeft: 44 },
  compact: { paddingVertical: 10 },
  main: { flex: 1 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 },
  name: { flexShrink: 1, fontWeight: 700 },
  faint: { opacity: 0.7 },
  chapter: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: RADIUS.sm },
  chapterText: { fontWeight: 600 },
  body: { marginTop: 2 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
})
