import { useMutation, useQueryClient } from '@tanstack/react-query'
import { reviewPrompt } from '@truyenoi/api/review'
import { noContentSchema } from '@truyenoi/api/schemas'
import type { StoryDetail } from '@truyenoi/api/types'
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight'
import { StarIcon } from 'phosphor-react-native/src/icons/Star'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { api, sessionOver } from '@/api/client'
import { useSession } from '@/api/session'
import { ItemMenu } from '@/comments/ItemMenu'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'
import { TOAST_FAILED, useToast } from '@/ui/Toast'
import { ReviewForm } from './ReviewForm'
import { ReviewItem, ReviewSkeleton } from './ReviewItem'
import { showOwnReview, useReviews } from './use-reviews'

const SHOWN = 3

/** On the story page: one's own review, which can be changed here only, and the newest of the others. */
export function ReviewSection({ story, now }: { story: StoryDetail; now: Date }) {
  const { c, shadow } = useTheme()
  const { me } = useSession()
  const { reviews, total = 0, now: loadedAt, errorUpdateCount, refetch } = useReviews(story.slug)
  const [form, setForm] = useState({ open: false, key: 0 })
  const [asking, setAsking] = useState(false)
  const openForm = () => setForm(({ key }) => ({ open: true, key: key + 1 }))

  const mine = story.viewer?.review ?? null
  const prompt = reviewPrompt(story.viewer)
  // By the person, not by the review: right after a delete the old list still holds theirs.
  const others = reviews?.filter((r) => r.user.id !== me?.id).slice(0, SHOWN)
  const expected = Math.min(SHOWN, story.ratingCount - (mine ? 1 : 0))
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.bold}>
        Đánh giá <Text style={[styles.plain, { color: c.mu }]}>{story.ratingCount ? `★ ${story.rating.toFixed(1)} · ${story.ratingCount} lượt` : '· Chưa có lượt nào'}</Text>
      </Text>
      {mine ? (
        <View style={[styles.mine, { backgroundColor: c.sf, borderColor: c.line, ...shadow(3) }]}>
          <Text style={[FONT_SIZE.xs, styles.mineLabel, { color: c.mu }]}>Đánh giá của bạn</Text>
          <ReviewItem
            review={mine}
            now={now}
            actions={<>
              {story.viewer?.canReview && <Action label="Sửa" onPress={openForm} />}
              <Action label="Xóa" onPress={() => setAsking(true)} />
            </>}
          />
        </View>
      ) : prompt === 'write' ? (
        <Button variant="outline" icon={StarIcon} onPress={openForm} style={styles.write}>Chấm điểm của bạn</Button>
      ) : prompt === 'read-first' ? (
        <Text style={[FONT_SIZE.body, styles.hint, { color: c.mu }]}>Đọc ít nhất 1 chương để chấm điểm.</Text>
      ) : null}
      {others ? others.map((r) => <ReviewItem key={r.id} review={r} now={loadedAt} actions={<ItemMenu target={{ kind: 'review', id: r.id, user: r.user }} />} />)
        : errorUpdateCount > 0 ? (
          <View style={styles.failed}>
            <Text style={[FONT_SIZE.body, { color: c.mu }]}>Không tải được đánh giá.</Text>
            <Button variant="outline" onPress={() => void refetch()}>Thử lại</Button>
          </View>
        )
        : expected > 0 && <View accessible accessibilityLabel="Đang tải">{Array.from({ length: expected }, (_, i) => <ReviewSkeleton key={i} />)}</View>}
      {total > SHOWN && (
        <Pressable accessibilityRole="link" onPress={() => openHref(`/truyen/${story.slug}/danh-gia`)} style={styles.all}>
          <Text style={[styles.allText, { color: c.ac }]}>Xem tất cả {total} đánh giá</Text>
          <CaretRightIcon size={14} color={c.ac} />
        </Pressable>
      )}
      <ReviewForm key={form.key} slug={story.slug} open={form.open} initial={mine} onClose={() => setForm((f) => ({ ...f, open: false }))} />
      <DeleteSheet slug={story.slug} open={asking} onClose={() => setAsking(false)} />
    </View>
  )
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.action}>
      <Text style={[FONT_SIZE.xs, { color: c.mu }]}>{label}</Text>
    </Pressable>
  )
}

function DeleteSheet({ slug, open, onClose }: { slug: string; open: boolean; onClose: () => void }) {
  const { c } = useTheme()
  const toast = useToast()
  const queries = useQueryClient()
  const { mutate, isPending } = useMutation({
    mutationFn: () => api(`/api/v1/me/reviews/${encodeURIComponent(slug)}`, noContentSchema, { method: 'DELETE' }),
    onSuccess: () => showOwnReview(queries, slug, null),
  })
  const remove = () => mutate(undefined, {
    onSuccess: () => { onClose(); toast('Đã xóa đánh giá') },
    onError: (error) => { if (!sessionOver(error)) toast(TOAST_FAILED, 'error') },
  })
  return (
    <Sheet
      open={open}
      title="Xóa đánh giá của bạn?"
      onClose={onClose}
      footer={
        <View style={styles.actions}>
          <Button variant="destructive" busy={isPending} onPress={remove}>Xóa</Button>
          <Button variant="outline" disabled={isPending} onPress={onClose}>Hủy</Button>
        </View>
      }
    >
      <Text style={[FONT_SIZE.sm, { color: c.mu }]}>Số sao và nhận xét của bạn sẽ bị gỡ khỏi truyện này.</Text>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  section: { marginTop: 24 },
  bold: { fontWeight: 700 },
  plain: { fontWeight: 400 },
  mine: { marginTop: 8, paddingTop: 10, paddingHorizontal: 14, borderWidth: 1, borderRadius: RADIUS['2xl'] },
  mineLabel: { fontWeight: 600 },
  write: { alignSelf: 'flex-start', marginTop: 8 },
  hint: { marginTop: 8 },
  action: { minWidth: 44, minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  failed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 14 },
  all: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  allText: { flexShrink: 1, fontWeight: 600 },
  actions: { gap: 8 },
})
