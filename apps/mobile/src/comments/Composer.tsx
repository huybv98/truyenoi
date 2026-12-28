import { COMMENT_MAX, commentErrorText } from '@truyenoi/api/comment'
import { XIcon } from 'phosphor-react-native/src/icons/X'
import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { onSignOut } from '@/api/auth'
import { useBottomBar } from '@/listen/room'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Sheet } from '@/ui/Sheet'
import { Text, useTextScale } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useSendComment, type ReplyTo } from './use-comments'

const LABEL = 'Viết bình luận'
const HINT = 'Viết bình luận…'
const LINES = 5
const PADDING = 10

// What was typed at the end of a chapter, by `slug/n`. Not in the box itself: the reader's list drops a row that is out of
// sight, or uses it for another chapter, and a comment that was refused must still be there on the way back.
const drafts = new Map<string, string>()
onSignOut(() => drafts.clear())

/**
 * The bar at the foot of the comments page. With `color`, the text colour of the reader, it is a box at the end of a chapter
 * that opens the same form in a sheet.
 */
export function Composer({ slug, n, replyTo = null, onReplyTo, color }: {
  slug: string; n: number | null; replyTo?: ReplyTo | null; onReplyTo?: Dispatch<SetStateAction<ReplyTo | null>>; color?: string
}) {
  const { c } = useTheme()
  const scale = useTextScale()
  const toast = useToast()
  const chapter = color === undefined ? null : `${slug}/${n}`
  const [text, setText] = useState(() => (chapter && drafts.get(chapter)) ?? '')
  const [open, setOpen] = useState(false)
  const { mutate, isPending, error } = useSendComment(slug, n)
  const refusal = error && commentErrorText(error)
  // Not a live region: iOS has none.
  useEffect(() => { if (refusal) AccessibilityInfo.announceForAccessibility(refusal) }, [refusal])

  const change = (now: string) => {
    setText(now)
    if (chapter) drafts.set(chapter, now)
  }

  const send = () => mutate({ body: text.trim(), replyTo }, {
    onSuccess: () => {
      // What was typed or chosen while it was being sent stays.
      setText((now) => (now === text ? '' : now))
      if (chapter && drafts.get(chapter) === text) drafts.delete(chapter)
      onReplyTo?.((now) => (now === replyTo ? null : now))
      setOpen(false)
      if (color === undefined) toast('Đã đăng bình luận')
    },
  })

  const form = (
    <View style={styles.form}>
      {replyTo && (
        <View accessibilityLiveRegion="polite" style={styles.reply}>
          <Text style={[FONT_SIZE.body, styles.replyText, { color: c.mu }]}>Đang trả lời <Text style={[styles.name, { color: c.fg }]}>{replyTo.name}</Text></Text>
          <Button variant="ghost" size="icon" icon={XIcon} accessibilityLabel="Hủy trả lời" onPress={() => onReplyTo?.(null)} />
        </View>
      )}
      {refusal && <Text style={[FONT_SIZE.body, { color: c.ac }]}>{refusal}</Text>}
      <View style={styles.row}>
        <View style={styles.field}>
          <Input
            label={LABEL}
            labelHidden
            placeholder={HINT}
            multiline
            autoFocus={open}
            value={text}
            maxLength={COMMENT_MAX}
            onChangeText={change}
            style={{ paddingVertical: PADDING, maxHeight: 2 * PADDING + LINES * FONT_SIZE.base.lineHeight * scale }}
          />
        </View>
        <Button busy={isPending} disabled={text.trim() === ''} onPress={send} style={styles.send}>Gửi</Button>
      </View>
      {text.length > COMMENT_MAX - 200 && <Text style={[FONT_SIZE.xs, styles.count, { color: c.mu }]}>{text.length}/{COMMENT_MAX}</Text>}
    </View>
  )

  if (color === undefined) return <Bar>{form}</Bar>
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={LABEL} onPress={() => setOpen(true)} style={[styles.box, { borderColor: `${color}4d` }]}>
        <Text numberOfLines={1} style={[{ color }, text === '' && styles.hint]}>{text || HINT}</Text>
      </Pressable>
      {/* Not a field in the reader's list: the keyboard could cover it there, and showing it would move the place of reading. */}
      <Sheet open={open} title={LABEL} onClose={() => { if (!isPending) setOpen(false) }} footer={form}>{null}</Sheet>
    </>
  )
}

function Bar({ children }: { children: ReactNode }) {
  const { c } = useTheme()
  const { bottom } = useSafeAreaInsets()
  const onLayout = useBottomBar()
  return <View testID="composer" onLayout={onLayout} style={[styles.bar, { paddingBottom: PADDING + bottom, backgroundColor: c.sf, borderColor: c.bd }]}>{children}</View>
}

// On a low screen with the keyboard open only the field gives way: every view around it has flexShrink, nothing beside it has.
const styles = StyleSheet.create({
  bar: { flexShrink: 1, paddingTop: PADDING, paddingHorizontal: GUTTER, borderTopWidth: 1 },
  form: { flexShrink: 1, gap: 8 },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  replyText: { flex: 1 },
  name: { fontWeight: 700 },
  row: { flexShrink: 1, flexDirection: 'row', gap: 8 },
  field: { flex: 1 },
  send: { alignSelf: 'flex-end', paddingHorizontal: 20 },
  count: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  box: { minHeight: 44, justifyContent: 'center', marginVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderRadius: RADIUS.lg },
  hint: { opacity: 0.7 },
})
