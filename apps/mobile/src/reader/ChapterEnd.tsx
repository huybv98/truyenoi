import { CHAIN_TEXT, READ_TOO_FAST } from '@truyenoi/api/reader'
import type { Chapter } from '@truyenoi/api/types'
import type { Icon } from 'phosphor-react-native'
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft'
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight'
import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CommentList } from '@/comments/CommentList'
import { FLOAT, useRoom } from '@/listen/room'
import { openHref } from '@/nav/href'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import type { ChainStatus } from './use-chain'

/** Below each chapter: the way to its neighbours and its comments. Draw it only near the end: it asks for the comments. `color` has 6 digits. */
export function ChapterEnd({ slug, chapter: { n, prevN, nextN, commentCount }, color, onJump }: { slug: string; chapter: Chapter; color: string; onJump: (n: number) => void }) {
  const border = { borderColor: `${color}4d` }
  const neighbour = (to: number | null, label: string, left?: Icon, right?: Icon) => {
    const [Left, Right] = [left, right]
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: to === null }} disabled={to === null} onPress={() => { if (to !== null) onJump(to) }} style={[styles.button, border, to === null && styles.off]}>
        {Left && <Left size={16} color={color} />}
        <Text style={[FONT_SIZE.sm, { color }]}>{label}</Text>
        {Right && <Right size={16} color={color} />}
      </Pressable>
    )
  }
  return (
    <View style={styles.end}>
      {nextN !== null && <View style={[styles.over, { borderColor: `${color}33` }]}><Text style={[FONT_SIZE.body, styles.quiet, { color }]}>Hết chương {n}</Text></View>}
      <View style={styles.neighbours}>
        {neighbour(prevN, 'Chương trước', CaretLeftIcon)}
        {neighbour(nextN, 'Chương sau', undefined, CaretRightIcon)}
      </View>
      <Pressable accessibilityRole="link" onPress={() => openHref(`/truyen/${slug}/binh-luan?chapter=${n}`)} style={[styles.button, styles.comments, border]}>
        <ChatCircleIcon size={18} color={color} />
        <Text style={[FONT_SIZE.sm, { color }]}>Bình luận chương {n} ({commentCount})</Text>
      </Pressable>
      <CommentList slug={slug} n={n} color={color} />
    </View>
  )
}

/** Below the last chapter that is loaded: what follows, or why nothing does. */
export function ChainEnd({ status, color, onRetry }: { status: ChainStatus; color: string; onRetry: () => void }) {
  const { bottom } = useSafeAreaInsets()
  const room = useRoom()
  const failed = status === 'failed' || status === 'too-fast'
  const text = failed ? (status === 'failed' ? CHAIN_TEXT.failed : READ_TOO_FAST) : status === 'loading' ? CHAIN_TEXT.loading : status === 'end' ? CHAIN_TEXT.end : null
  return (
    <View style={[styles.chain, { paddingBottom: 96 + bottom + (room && FLOAT + room) }]}>
      {text && <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.body, !failed && styles.quiet, styles.chainText, { color }]}>{text}</Text>}
      {failed && (
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
          <Text style={[FONT_SIZE.body, styles.retryText, { color }]}>Thử lại</Text>
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  end: { paddingHorizontal: GUTTER, paddingTop: 24, paddingBottom: 24 },
  over: { marginBottom: 24, paddingTop: 12, borderTopWidth: 1 },
  quiet: { textAlign: 'center', opacity: 0.7 },
  neighbours: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  button: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, borderWidth: 1, borderRadius: RADIUS.lg },
  off: { opacity: 0.4 },
  comments: { marginTop: 16 },
  chain: { alignItems: 'center', paddingHorizontal: GUTTER, paddingTop: 8 },
  chainText: { textAlign: 'center' },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  retryText: { textDecorationLine: 'underline' },
})
