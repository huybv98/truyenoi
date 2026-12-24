import { useMutation } from '@tanstack/react-query'
import { ApiClientError } from '@truyenoi/api/client'
import { CLAIM_MAX, claimErrors } from '@truyenoi/api/copyright-claim'
import { copyrightClaimSchema } from '@truyenoi/api/schemas'
import type { CopyrightClaimInput } from '@truyenoi/api/types'
import { CheckIcon } from 'phosphor-react-native/src/icons/Check'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'

const TITLE = 'Báo vi phạm bản quyền'

/** The small link at the end of the story's facts, and its form. */
export function CopyrightClaim({ slug }: { slug: string }) {
  const { c } = useTheme()
  const [sheet, setSheet] = useState({ open: false, key: 0 })
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setSheet(({ key }) => ({ open: true, key: key + 1 }))} style={styles.start}>
        <Text style={[FONT_SIZE.body, styles.startText, { color: c.mu }]}>{TITLE}</Text>
      </Pressable>
      {/* A new key for each opening: the form starts empty. */}
      <CopyrightClaimSheet key={sheet.key} slug={slug} open={sheet.open} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
    </>
  )
}

function CopyrightClaimSheet({ slug, open, onClose }: { slug: string; open: boolean; onClose: () => void }) {
  const { c } = useTheme()
  const [values, setValues] = useState({ name: '', email: '', description: '', evidenceUrl: '' })
  const [confirm, setConfirm] = useState(false)
  const [found, setFound] = useState<Record<string, string>>({})
  const { mutate, isPending, isSuccess, error, reset } = useMutation({
    mutationFn: (input: CopyrightClaimInput) => api(`/api/v1/stories/${encodeURIComponent(slug)}/copyright-claims`, copyrightClaimSchema, { method: 'POST', body: JSON.stringify(input) }),
  })
  // What this form found, or else what the server did.
  const fields = Object.keys(found).length ? found : (error instanceof ApiClientError && error.fields) || {}

  const submit = () => {
    const input = { ...values, confirm }
    const errors = claimErrors(input)
    setFound(errors)
    if (Object.keys(errors).length) reset()
    else mutate(input)
  }
  // Not while it is being sent: nobody would see that it failed.
  const close = () => { if (!isPending) onClose() }
  const field = (key: keyof typeof values) => ({
    value: values[key], maxLength: CLAIM_MAX[key], error: fields[key], onChangeText: (text: string) => setValues((v) => ({ ...v, [key]: text })),
  })

  return (
    <Sheet
      open={open}
      title={TITLE}
      onClose={close}
      footer={isSuccess ? <Button variant="outline" onPress={close}>Đóng</Button> : (
        <View style={styles.actions}>
          <Button busy={isPending} onPress={submit}>Gửi khiếu nại</Button>
          <Button variant="outline" onPress={close}>Hủy</Button>
        </View>
      )}
    >
      {isSuccess ? <Text accessibilityLiveRegion="polite" style={FONT_SIZE.sm}>Đã gửi khiếu nại. Quản trị viên sẽ liên hệ qua email nếu cần thêm thông tin.</Text> : (
        <View style={styles.form}>
          <Text style={[FONT_SIZE.sm, { color: c.mu }]}>Quản trị viên xem xét và gỡ truyện nếu đúng là đăng lại khi chưa được phép.</Text>
          <Input label="Họ tên" autoComplete="name" {...field('name')} />
          <Input label="Email liên hệ" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect={false} {...field('email')} />
          <Input label="Mô tả vi phạm" multiline style={styles.description} placeholder="Tác phẩm gốc của bạn là gì, đăng ở đâu, từ khi nào" {...field('description')} />
          <Input label="Link bằng chứng (không bắt buộc)" inputMode="url" autoCapitalize="none" autoCorrect={false} placeholder="https://" {...field('evidenceUrl')} />
          <View>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: confirm }} accessibilityHint={fields.confirm} onPress={() => setConfirm((on) => !on)} style={styles.confirm}>
              <View style={[styles.box, { borderColor: fields.confirm ? c.destructive : c.mu }, confirm && { backgroundColor: c.acb, borderColor: c.acb }]}>
                {confirm && <CheckIcon size={14} weight="bold" color={c['primary-foreground']} />}
              </View>
              <Text style={[FONT_SIZE.sm, styles.confirmText]}>Tôi là chủ sở hữu hoặc được ủy quyền</Text>
            </Pressable>
            {fields.confirm && <Text style={[FONT_SIZE.body, styles.confirmError, { color: c.destructive }]}>{fields.confirm}</Text>}
          </View>
          {error && !Object.keys(fields).length && <Text accessibilityLiveRegion="assertive" style={[FONT_SIZE.body, { color: c.destructive }]}>{error.message}</Text>}
        </View>
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  start: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  startText: { fontWeight: 700 },
  form: { gap: 14 },
  description: { minHeight: 92, maxHeight: 200 },
  confirm: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  box: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: RADIUS.sm },
  confirmText: { flex: 1, fontWeight: 500 },
  // At least 8: the accent room of Text would take taps from the checkbox.
  confirmError: { marginTop: 8 },
  actions: { gap: 8 },
})
