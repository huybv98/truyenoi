import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query'
import { REPORT_REASON } from '@truyenoi/api/comment'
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
import { blocksChanged } from './blocks'

type Target = { kind: 'comment' | 'review'; id: string; user: { id: string; name: string } }

/** "Báo cáo" and "Chặn" for something that another person wrote; nothing on one's own. */
export function ItemMenu({ target }: { target: Target }) {
  const { c } = useTheme()
  const { me } = useSession()
  const [open, setOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  if (me?.id === target.user.id) return null
  const close = () => setOpen(false)
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Tùy chọn" onPress={() => { setAsking(false); setOpen(true) }} style={styles.button}>
        <DotsThreeIcon size={18} weight="bold" color={c.mu} />
      </Pressable>
      {/* One sheet for both steps: iOS may not show a second one that opens while the first closes. */}
      <Sheet open={open} title={asking ? `Chặn ${target.user.name}?` : 'Tùy chọn'} onClose={close}>
        {asking ? <BlockQuestion userId={target.user.id} onClose={close} /> : (
          <View style={styles.choices}>
            <Report target={target} onDone={close} />
            <Button variant="destructive" onPress={() => setAsking(true)}>{`Chặn ${target.user.name}`}</Button>
          </View>
        )}
      </Sheet>
    </>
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
