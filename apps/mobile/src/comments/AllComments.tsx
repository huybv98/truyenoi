import { skipToken, useQuery } from '@tanstack/react-query'
import type { Comment, StoryDetail } from '@truyenoi/api/types'
import { useRouter } from 'expo-router'
import { HeartIcon } from 'phosphor-react-native/src/icons/Heart'
import { useMemo, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { qk } from '@/api/queries'
import { useRoom } from '@/listen/room'
import { ReviewSkeleton } from '@/story/ReviewItem'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { ErrorState } from '@/ui/ErrorState'
import { Segmented } from '@/ui/Segmented'
import { Text } from '@/ui/Text'
import { CommentItem } from './CommentItem'
import { Composer } from './Composer'
import { ItemMenu } from './ItemMenu'
import { useComments, useLike, type CommentSort, type ReplyTo } from './use-comments'

/** `root` is the thread that an answer to this comment joins. */
type Row = { comment: Comment; root: Comment; at: number }

/** The comments page of a story, or of its chapter `n`. Give it a new `key` for another chapter. */
export function AllComments({ story: { slug, title, commentCount }, n, sort }: { story: StoryDetail; n: number | null; sort: CommentSort }) {
  const { c } = useTheme()
  const { bottom } = useSafeAreaInsets()
  const room = useRoom()
  const router = useRouter()
  const [chosen, setReplyTo] = useState<ReplyTo | null>(null)
  // Over once one of the writers is blocked, on whatever screen: the answer would join a thread that is gone from here.
  const { data: blocked = [] } = useQuery<string[]>({ queryKey: qk.justBlocked, queryFn: skipToken })
  const replyTo = chosen?.writers.some((id) => blocked.includes(id, chosen.blockedBefore)) ? null : chosen
  const { threads, count = n === null ? commentCount : undefined, loaded, failed, hasMore, loadingMore, moreFailed, loadMore, retry } = useComments(slug, n, sort)
  const rows = useMemo(() => threads.flatMap(({ comment: root, at }): Row[] => [root, ...root.replies].map((comment) => ({ comment, root, at }))), [threads])
  return (
    // The list shrinks for the keyboard. The composer's room for the phone's own bar needs none: it goes behind the keyboard.
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-bottom} style={styles.fill}>
      <FlatList
        testID="comments"
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={rows}
        keyExtractor={({ comment }) => comment.id}
        renderItem={({ item }) => (
          <CommentRow
            slug={slug}
            row={item}
            onReply={({ comment, root }) => setReplyTo({ id: comment.id, rootId: root.id, name: comment.user.name, writers: [comment.user.id, root.user.id], blockedBefore: blocked.length })}
          />
        )}
        ListHeaderComponent={
          <View style={styles.head}>
            <Text accessibilityRole="header" style={[FONT_SIZE.xl, styles.title]}>Bình luận{count !== undefined && ` (${count})`}</Text>
            <Text style={[FONT_SIZE.body, { color: c.mu }]}>{title}{n !== null && ` · Chương ${n}`}</Text>
            <View style={styles.sort}>
              <Segmented<CommentSort>
                label="Sắp xếp bình luận"
                value={sort}
                options={[{ value: 'new', label: 'Mới nhất' }, { value: 'top', label: 'Nổi bật' }]}
                onChange={(value) => router.setParams({ sort: value === 'top' ? 'top' : undefined })}
              />
            </View>
          </View>
        }
        ListFooterComponent={
          failed ? <View style={styles.failed}><ErrorState onRetry={retry} /></View>
            : !loaded ? <View accessible accessibilityLabel="Đang tải"><ReviewSkeleton /><ReviewSkeleton /><ReviewSkeleton /></View>
            : hasMore ? (
              <>
                {loadingMore && <><ReviewSkeleton /><ReviewSkeleton /></>}
                <View style={styles.more}>
                  {moreFailed && !loadingMore && <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.body, { color: c.mu }]}>Không tải được thêm bình luận.</Text>}
                  <Button variant="outline" disabled={loadingMore} onPress={loadMore}>{loadingMore ? 'Đang tải…' : moreFailed ? 'Thử lại' : 'Xem thêm bình luận'}</Button>
                </View>
              </>
            )
            : rows.length === 0 ? <Text style={[styles.empty, { color: c.mu }]}>Chưa có bình luận nào. Hãy là người đầu tiên.</Text>
            : undefined
        }
        contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 16 + room }}
      />
      <Composer slug={slug} n={n} replyTo={replyTo} onReplyTo={setReplyTo} />
    </KeyboardAvoidingView>
  )
}

function CommentRow({ slug, row, onReply }: { slug: string; row: Row; onReply: (row: Row) => void }) {
  const { comment, root, at } = row
  const { c } = useTheme()
  const { liked, likes, toggle } = useLike(slug, comment)
  return (
    <CommentItem
      comment={comment}
      now={new Date(at)}
      isReply={comment.id !== root.id}
      actions={<>
        <Pressable accessibilityRole="button" accessibilityLabel={`Thích (${likes})`} accessibilityState={{ selected: liked }} onPress={toggle} style={styles.action}>
          <HeartIcon size={13} weight={liked ? 'fill' : 'regular'} color={liked ? c.ac : c.mu} />
          <Text style={[FONT_SIZE.xs, { color: liked ? c.ac : c.mu }]}>{likes}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => onReply(row)} style={styles.action}>
          <Text style={[FONT_SIZE.xs, { color: c.mu }]}>Trả lời</Text>
        </Pressable>
        <ItemMenu target={{ kind: 'comment', id: comment.id, user: comment.user }} />
      </>}
    />
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingTop: 16 },
  title: { fontWeight: 800, letterSpacing: -0.5 },
  sort: { maxWidth: 320, marginTop: 12 },
  action: { minWidth: 44, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  more: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16 },
  failed: { paddingVertical: 24 },
  empty: { marginVertical: 24 },
})
