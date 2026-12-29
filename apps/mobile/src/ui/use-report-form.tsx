import { useMutation, useMutationState } from '@tanstack/react-query'
import { NOTE_MAX } from '@truyenoi/api/chapter-report'
import { noContentSchema } from '@truyenoi/api/schemas'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from './Button'
import { Input } from './Input'
import { Text } from './Text'

type Form = {
  path: string
  /** Who does not learn of it, above the question. */
  promise?: string
  question: string
  reasons: { value: string; label: string }[]
  example?: string
  submit?: string
  /** Takes the place of the form once it is sent. */
  thanks?: string
  onClose: () => void
}

/**
 * One reason and an optional note, POSTed to `path`. A hook and not a component, because the parts go to different places of
 * the owner's `Sheet`: its content, its footer and its `onClose`. Give the owner a new `key` for each opening, so that it starts empty.
 */
export function useReportForm({
  path, promise, question, reasons, example, onClose,
  submit = 'Gửi báo cáo', thanks = 'Đã gửi báo cáo. Cảm ơn bạn, quản trị viên sẽ xem xét.',
}: Form) {
  const { c } = useTheme()
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [unchosen, setUnchosen] = useState(false)
  const { mutate, isPending, isSuccess, error } = useMutation({
    mutationKey: ['report', path],
    gcTime: Infinity,
    mutationFn: () => api(path, noContentSchema, { method: 'POST', body: JSON.stringify({ reason, note: note.trim() || null }) }),
  })
  // Not while it is being sent: nobody would see that it failed, and the note would be gone.
  const close = () => { if (!isPending) onClose() }
  const problem = unchosen ? 'Chọn một lý do' : error?.message

  return {
    close,
    footer: isSuccess ? <Button variant="outline" onPress={close}>Đóng</Button> : (
      <View style={styles.send}>
        {/* Here and not under the note: the end of the form can be out of sight, behind the footer or the keyboard. */}
        {problem && <Text accessibilityLiveRegion="assertive" style={[FONT_SIZE.body, { color: c.destructive }]}>{problem}</Text>}
        <Button busy={isPending} onPress={() => (reason ? mutate() : setUnchosen(true))}>{submit}</Button>
      </View>
    ),
    content: (
      <View style={styles.form}>
        {promise && <Text style={[FONT_SIZE.sm, { color: c.mu }]}>{promise}</Text>}
        {isSuccess ? <Text accessibilityLiveRegion="polite" style={FONT_SIZE.sm}>{thanks}</Text> : (
          <>
            <View accessibilityRole="radiogroup" accessibilityLabel={question}>
              <Text style={[FONT_SIZE.body, { color: c.mu }]}>{question}</Text>
              <View style={styles.reasons}>
                {reasons.map(({ value, label }) => (
                  <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: reason === value }} onPress={() => { setReason(value); setUnchosen(false) }} style={styles.reason}>
                    <View style={[styles.ring, { borderColor: reason === value ? c.ac : c.mu }]}>{reason === value && <View style={[styles.dot, { backgroundColor: c.ac }]} />}</View>
                    <Text style={[FONT_SIZE.sm, styles.label]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <Input label="Ghi chú (không bắt buộc)" multiline maxLength={NOTE_MAX} value={note} onChangeText={setNote} placeholder={example} style={styles.note} />
          </>
        )}
      </View>
    ),
  }
}

/** The server answers a second report like the first one, so the app itself remembers what it sent to `path`, until sign-out or restart. */
export const useReported = (path: string): boolean => useMutationState({ filters: { mutationKey: ['report', path], status: 'success' } }).length > 0

const styles = StyleSheet.create({
  form: { gap: 14 },
  send: { gap: 8 },
  reasons: { marginTop: 8 },
  reason: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  ring: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderRadius: 9 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  label: { flex: 1 },
  // Three lines, and it scrolls from seven on.
  note: { minHeight: 90, maxHeight: 190 },
})
