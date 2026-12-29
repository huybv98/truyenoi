import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query'
import { REPORT_REASON } from '@truyenoi/api/comment'
import { USER_REPORT_REASONS } from '@truyenoi/api/content-report'
import { noContentSchema } from '@truyenoi/api/schemas'
import { DotsThreeIcon } from 'phosphor-react-native/src/icons/DotsThree'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { useSession } from '@/api/session'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'
import { TOAST_FAILED, useToast } from '@/ui/Toast'
import { useReported, useReportForm } from '@/ui/use-report-form'
import { blocksChanged } from './blocks'

type Target = { kind: 'comment' | 'review'; id: string; user: { id: string; name: string } }

/** "Báo cáo", "Báo cáo người này" and "Chặn" for something that another person wrote; nothing on one's own. */
export function ItemMenu({ target }: { target: Target }) {
  const { c } = useTheme()
  const { me } = useSession()
  const [sheet, setSheet] = useState({ open: false, key: 0 })
  if (me?.id === target.user.id) return null
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Tùy chọn" onPress={() => setSheet(({ key }) => ({ open: true, key: key + 1 }))} style={styles.button}>
        <DotsThreeIcon size={18} weight="bold" color={c.mu} />
      </Pressable>
      {/* A new key for each opening: it starts at the choices, with an empty form. Not there before, as every row of a list has one. */}
      {sheet.key > 0 && <MenuSheet key={sheet.key} target={target} open={sheet.open} onClose={() => setSheet((s) => ({ ...s, open: false }))} />}
    </>
  )
}

/** One sheet for all steps: iOS may not show a second one that opens while the first closes. */
function MenuSheet({ target, open, onClose }: { target: Target; open: boolean; onClose: () => void }) {
  const { user } = target
  const [step, setStep] = useState<'choices' | 'report' | 'block'>('choices')
  const path = `/api/v1/users/${encodeURIComponent(user.id)}/report`
  const reported = useReported(path)
  const form = useReportForm({
    path,
    promise: 'Người này không biết ai đã báo cáo.',
    question: 'Người này vi phạm điều gì?',
    reasons: USER_REPORT_REASONS,
    submit: 'Gửi báo cáo',
    thanks: 'Đã gửi báo cáo. Cảm ơn bạn, quản trị viên sẽ xem xét.',
    onClose,
  })
  const title = { choices: 'Tùy chọn', report: `Báo cáo ${user.name}`, block: `Chặn ${user.name}?` }[step]
  return (
    <Sheet open={open} title={title} onClose={form.close} footer={step === 'report' && form.footer}>
      {step === 'choices' && (
        <View style={styles.choices}>
          <Report target={target} onDone={onClose} />
          <Button variant="outline" disabled={reported} onPress={() => setStep('report')}>{reported ? 'Đã báo cáo người này' : 'Báo cáo người này'}</Button>
          <Button variant="destructive" onPress={() => setStep('block')}>{`Chặn ${user.name}`}</Button>
        </View>
      )}
      {step === 'report' && form.content}
      {step === 'block' && <BlockQuestion userId={user.id} onClose={onClose} />}
    </Sheet>
  )
}

function Report({ target: { kind, id }, onDone }: { target: Target; onDone: () => void }) {
  const toast = useToast()
  const mutationKey = ['report', kind, id]
  // The server answers a second report like the first one, so the app itself remembers what it sent, until sign-out or restart.
  const sent = useMutationState({ filters: { mutationKey }, select: ({ state }) => state.status })
  const reported = sent.includes('success')
  const { mutate } = useMutation({
    mutationKey,
    gcTime: Infinity,
    mutationFn: () => api(`/api/v1/${kind}s/${encodeURIComponent(id)}/report`, noContentSchema, { method: 'POST', body: JSON.stringify({ reason: REPORT_REASON }) }),
    onSuccess: () => toast('Đã gửi báo cáo'),
    onError: () => toast(TOAST_FAILED, 'error'),
  })
  return (
    <Button variant="outline" busy={sent.includes('pending')} disabled={reported} onPress={() => mutate(undefined, { onSuccess: onDone })}>
      {reported ? 'Đã báo cáo' : 'Báo cáo'}
    </Button>
  )
}

function BlockQuestion({ userId, onClose }: { userId: string; onClose: () => void }) {
  const { c } = useTheme()
  const toast = useToast()
  const queries = useQueryClient()
  const { mutate, isPending } = useMutation({
    mutationFn: () => api(`/api/v1/me/blocks/${encodeURIComponent(userId)}`, noContentSchema, { method: 'PUT' }),
    onSuccess: () => {
      blocksChanged(queries, userId)
      // Without the name: a toast can outlive a sign-out.
      toast('Đã chặn người này')
    },
    // The server says in Vietnamese why it refuses, for example at 500 people.
    onError: (error) => toast(error.message, 'error'),
  })
  return (
    <View style={styles.choices}>
      <Text style={[FONT_SIZE.sm, { color: c.mu }]}>Bạn sẽ không thấy bình luận và đánh giá của người này nữa.</Text>
      <Button variant="destructive" busy={isPending} onPress={() => mutate(undefined, { onSuccess: onClose })}>Chặn</Button>
      <Button variant="outline" disabled={isPending} onPress={onClose}>Hủy</Button>
    </View>
  )
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  choices: { gap: 8 },
})
