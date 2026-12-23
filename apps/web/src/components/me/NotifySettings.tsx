'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { notifySettingsSchema } from '@truyenoi/api/schemas'
import type { NotifySettings as Settings, NotifySettingsInput } from '@truyenoi/api/types'
import { disablePush, enablePush, readPushState, type PushState } from '@/lib/push-client'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

const KINDS: { value: Settings['kinds'][number]; label: string }[] = [
  { value: 'new_chapter', label: 'Chương mới' },
  { value: 'reply', label: 'Trả lời bình luận' },
  { value: 'system', label: 'Hệ thống' },
]
const NO_SWITCH: Partial<Record<PushState, string>> = {
  'ios-install': 'Trên iPhone, hãy bấm Chia sẻ, chọn Thêm vào MH chính, rồi mở Truyện Ơi từ đó để bật.',
  unsupported: 'Trình duyệt này không hỗ trợ thông báo đẩy.',
}

// The label spans the row, so the whole row is the touch target, not just the small switch.
function Row({ id, title, hint, children }: { id: string; title: string; hint: string; children?: ReactNode }) {
  const text = <><span className="text-base">{title}</span><span className="text-xs text-mu">{hint}</span></>
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      {children ? <Label htmlFor={id} className="grid flex-1 gap-0.5 py-1 font-normal">{text}</Label> : <div className="grid gap-0.5 py-1 leading-none">{text}</div>}
      {children}
    </div>
  )
}

// Push is per browser, the rest per account. Every control moves only once the change has been saved, so a failure never
// shows the wrong state. A row whose service is not configured on the server is left out.
export function NotifySettings({ userId, email, initial, pushKey, emailAvailable }: {
  userId: string; email: string; initial: Settings; pushKey: string | null; emailAvailable: boolean
}) {
  const toast = useToast()
  const [settings, setSettings] = useState(initial)
  const [push, setPush] = useState<PushState | null>(null) // null: still reading
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!pushKey) return
    let gone = false
    readPushState(userId).catch((): PushState => 'unsupported').then((s) => { if (!gone) setPush(s) })
    return () => { gone = true }
  }, [pushKey, userId])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
    } catch (e) {
      toast(e instanceof Error && e.message ? e.message : TOAST_FAILED, 'error')
    } finally {
      setBusy(false)
    }
  }
  const save = (input: NotifySettingsInput) => run(async () => {
    setSettings(await apiFetch('/api/v1/me/notify-settings', notifySettingsSchema, { method: 'PUT', body: JSON.stringify(input) }))
  })
  const togglePush = (on: boolean) => run(async () => {
    if (on && pushKey) return setPush(await enablePush(pushKey, userId))
    await disablePush()
    setPush('off')
  })

  if (!pushKey && !emailAvailable) return null
  const noSwitch = push && NO_SWITCH[push]
  return (
    <section aria-labelledby="cai-dat-thong-bao" className="mt-4 rounded-2xl border border-line bg-sf p-4 shadow-3">
      <h2 id="cai-dat-thong-bao" className="mb-1 text-base font-bold">Thông báo</h2>
      {pushKey && (
        <Row
          id="thong-bao-day" title="Thông báo trên thiết bị này"
          hint={noSwitch || (push === 'denied' ? 'Bạn đã chặn thông báo. Mở cài đặt trang của trình duyệt để cho phép.' : 'Báo ngay khi có chương mới, kể cả khi đã đóng site.')}
        >
          {!noSwitch && (
            <Switch id="thong-bao-day" checked={push === 'on'} disabled={busy || push === null || push === 'denied'} onCheckedChange={(on) => void togglePush(on)} />
          )}
        </Row>
      )}
      {emailAvailable && (
        <Row
          id="email-tom-tat" title="Email tóm tắt mỗi ngày"
          hint={settings.emailVerified ? `Gửi tới ${email} khi có thông báo chưa đọc.` : 'Email chưa được xác minh. Đặt lại mật khẩu qua email một lần để xác minh.'}
        >
          <Switch id="email-tom-tat" checked={settings.emailDigest} disabled={busy || !(settings.emailVerified || settings.emailDigest)} onCheckedChange={(on) => void save({ emailDigest: on })} />
        </Row>
      )}
      {emailAvailable && !settings.emailVerified && (
        <Link href="/quen-mat-khau" className="inline-flex min-h-11 items-center text-sm font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac">Đặt lại mật khẩu</Link>
      )}
      <fieldset className="mt-1">
        <legend className="text-xs text-mu">Nhận về</legend>
        <div className="flex flex-wrap gap-x-5">
          {KINDS.map(({ value, label }) => (
            <Label key={value} className="min-h-11 cursor-pointer gap-2 text-base font-normal">
              <Checkbox
                checked={settings.kinds.includes(value)} disabled={busy}
                onCheckedChange={(on) => void save({ kinds: KINDS.map((k) => k.value).filter((k) => (k === value ? on === true : settings.kinds.includes(k))) })}
              />
              {label}
            </Label>
          ))}
        </div>
      </fieldset>
    </section>
  )
}
