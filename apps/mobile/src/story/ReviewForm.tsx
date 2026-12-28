import { useMutation, useQueryClient } from '@tanstack/react-query'
import { REVIEW_MAX } from '@truyenoi/api/review'
import { reviewSchema } from '@truyenoi/api/schemas'
import type { Review } from '@truyenoi/api/types'
import { StarIcon } from 'phosphor-react-native/src/icons/Star'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { showOwnReview } from './use-reviews'

/** Give it a new `key` for each opening, so that its fields start from the saved review. */
export function ReviewForm({ slug, open, initial, onClose }: { slug: string; open: boolean; initial: Review | null; onClose: () => void }) {
  const { c } = useTheme()
  const toast = useToast()
  const queries = useQueryClient()
  // `initial` is there as soon as it is saved, while the sheet still fades.
  const [title] = useState(initial ? 'Sửa đánh giá' : 'Chấm điểm truyện')
  const [stars, setStars] = useState(initial?.stars ?? 0)
  const [body, setBody] = useState(initial?.body ?? '')
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => api(`/api/v1/me/reviews/${encodeURIComponent(slug)}`, reviewSchema, { method: 'PUT', body: JSON.stringify({ stars, body: body.trim() }) }),
    onSuccess: (saved) => showOwnReview(queries, slug, saved),
  })
  const send = () => mutate(undefined, { onSuccess: () => { onClose(); toast('Đã lưu đánh giá') } })
  // Not while it is being sent: nobody would see that it failed, and the text would be gone.
  const close = () => { if (!isPending) onClose() }

  return (
    <Sheet
      open={open}
      title={title}
      onClose={close}
      footer={
        <View style={styles.actions}>
          <Button busy={isPending} disabled={stars === 0} onPress={send}>Gửi đánh giá</Button>
          <Button variant="outline" disabled={isPending} onPress={close}>Hủy</Button>
        </View>
      }
    >
      <View style={styles.form}>
        <Text style={[FONT_SIZE.sm, { color: c.mu }]}>Chọn số sao, nhận xét nếu muốn.</Text>
        <View role="group" accessibilityLabel="Số sao" style={styles.stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} sao`} accessibilityState={{ selected: stars === n }} onPress={() => setStars(n)} style={styles.star}>
              <StarIcon size={28} weight={n <= stars ? 'fill' : 'regular'} color={c.ac} />
            </Pressable>
          ))}
        </View>
        <Input label="Nhận xét (không bắt buộc)" multiline value={body} maxLength={REVIEW_MAX} onChangeText={setBody} style={styles.text} />
        {body.length > REVIEW_MAX - 200 && <Text style={[FONT_SIZE.xs, styles.count, { color: c.mu }]}>{body.length}/{REVIEW_MAX}</Text>}
        {/* The server says in Vietnamese why it refuses. */}
        {error && <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.body, { color: c.ac }]}>{error.message}</Text>}
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  stars: { flexDirection: 'row' },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  // Four lines, and it scrolls from eight on.
  text: { minHeight: 114, maxHeight: 210 },
  count: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  actions: { gap: 8 },
})
