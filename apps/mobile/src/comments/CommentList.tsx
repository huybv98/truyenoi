import { Pressable, StyleSheet, View } from 'react-native'
import { openHref } from '@/nav/href'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'
import { CommentItem } from './CommentItem'
import { Composer } from './Composer'
import { useComments } from './use-comments'

const SHOWN = 3
type Props = { slug: string; n: number; color: string }

/**
 * At the end of a chapter: its newest comments, a box to write one and the way to all of them. No list of its own, since the
 * reader's list scrolls. `color` is the text colour of the reader, whose background is no colour of the theme.
 */
export function CommentList(props: Props) {
  // The reader's list may use a row again for another chapter: what was typed for this one must not go there.
  return <Newest key={`${props.slug}/${props.n}`} {...props} />
}

function Newest({ slug, n, color }: Props) {
  const { threads, count = 0, loaded, failed, retry } = useComments(slug, n, 'new')
  return (
    <View role="group" accessibilityLabel={`Bình luận mới của chương ${n}`} style={styles.section}>
      {threads.slice(0, SHOWN).map(({ comment, at }) => <CommentItem key={comment.id} comment={comment} now={new Date(at)} color={color} />)}
      {failed && (
        <View style={styles.failed}>
          <Text style={[FONT_SIZE.sm, { color }]}>Không tải được bình luận.</Text>
          <Button variant="outline" onPress={retry}>Thử lại</Button>
        </View>
      )}
      {loaded && threads.length === 0 && <Text style={[FONT_SIZE.sm, styles.empty, { color }]}>Chưa có bình luận nào cho chương này.</Text>}
      <Composer slug={slug} n={n} color={color} />
      {count > SHOWN && (
        <Pressable accessibilityRole="link" onPress={() => openHref(`/truyen/${slug}/binh-luan?chapter=${n}`)} style={styles.all}>
          <Text style={[FONT_SIZE.sm, styles.allText, { color }]}>Xem tất cả {count} bình luận</Text>
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { marginTop: 16 },
  failed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 10 },
  empty: { marginVertical: 8, opacity: 0.7 },
  all: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  allText: { textDecorationLine: 'underline' },
})
