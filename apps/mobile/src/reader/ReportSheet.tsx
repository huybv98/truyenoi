import { useMutation } from '@tanstack/react-query'
import { CHAPTER_REPORT_REASONS, NOTE_MAX } from '@truyenoi/api/chapter-report'
import { noContentSchema } from '@truyenoi/api/schemas'
import type { ChapterReportReason } from '@truyenoi/api/types'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'

/** "Báo lỗi chương" of every reader. Give it a new `key` for each opening, so that it starts empty. */
export function ReportSheet({ slug, n, open, onClose }: { slug: string; n: number; open: boolean; onClose: () => void }) {
  const { c } = useTheme()
  const [reason, setReason] = useState<ChapterReportReason | null>(null)
  const [note, setNote] = useState('')
  const [unchosen, setUnchosen] = useState(false)
  const { mutate, isPending, isSuccess, error } = useMutation({
    mutationFn: () => api(`/api/v1/stories/${encodeURIComponent(slug)}/chapters/${n}/reports`, noContentSchema, { method: 'POST', body: JSON.stringify({ reason, note: note.trim() || null }) }),
  })
  // Not while it is being sent: nobody would see that it failed, and the note would be gone.
  const close = () => { if (!isPending) onClose() }
  const problem = unchosen ? 'Chọn một lý do' : error?.message

  return (
    <Sheet
      open={open}
      title="Báo lỗi chương"
      onClose={close}
      footer={isSuccess ? <Button variant="outline" onPress={close}>Đóng</Button> : <Button busy={isPending} onPress={() => (reason ? mutate() : setUnchosen(true))}>Gửi báo lỗi</Button>}
    >
      {isSuccess ? <Text accessibilityLiveRegion="polite" style={FONT_SIZE.sm}>Đã gửi báo lỗi chương {n}. Cảm ơn bạn, tác giả sẽ xem và sửa.</Text> : (
        <View style={styles.form}>
          <View accessibilityRole="radiogroup" accessibilityLabel={`Chương ${n} gặp lỗi gì?`}>
            <Text style={[FONT_SIZE.body, { color: c.mu }]}>Chương {n} gặp lỗi gì?</Text>
            <View style={styles.reasons}>
              {CHAPTER_REPORT_REASONS.map(({ value, label }) => (
                <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: reason === value }} onPress={() => { setReason(value); setUnchosen(false) }} style={styles.reason}>
                  <View style={[styles.ring, { borderColor: reason === value ? c.ac : c.mu }]}>{reason === value && <View style={[styles.dot, { backgroundColor: c.ac }]} />}</View>
                  <Text style={[FONT_SIZE.sm, styles.label]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Input label="Ghi chú (không bắt buộc)" multiline maxLength={NOTE_MAX} value={note} onChangeText={setNote} placeholder="Ví dụ: đoạn 3 lặp lại đoạn 2" style={styles.note} />
          {problem && <Text accessibilityLiveRegion="assertive" style={[FONT_SIZE.body, { color: c.destructive }]}>{problem}</Text>}
        </View>
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  reasons: { marginTop: 8 },
  reason: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  ring: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderRadius: 9 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  label: { flex: 1 },
  // Three lines, and it scrolls from seven on.
  note: { minHeight: 90, maxHeight: 190 },
})
