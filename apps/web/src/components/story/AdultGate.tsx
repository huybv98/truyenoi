'use client'

import { ShieldWarning } from '@phosphor-icons/react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { meSettingsSchema } from '@truyenoi/api/schemas'
import { EmptyState } from '@/components/common/EmptyState'
import { Button } from '@/components/ui/button'

// Shown instead of an 18+ story's pages while the viewer's "Hiện truyện 18+" is off (spec 2026-12-13-pwa-18).
// Agreeing turns the setting on for the account, as the switch on Tôi does, then re-renders the page with the story.
export function AdultGate() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function proceed() {
    setBusy(true)
    setErr('')
    try {
      await apiFetch('/api/v1/me/settings', meSettingsSchema, { method: 'PUT', body: JSON.stringify({ showAdult: true }) })
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra')
      setBusy(false)
    }
  }
  // A link opened in a new tab has no page of ours to go back to.
  const goBack = () => (window.history.length > 1 ? router.back() : router.push('/'))

  return (
    <div className="container-page flex h-full items-center justify-center py-10">
      <EmptyState icon={ShieldWarning} title="Truyện có nội dung dành cho người từ 18 tuổi">
        <p className="max-w-sm text-body text-mu">Truyện 18+ đang ẩn theo cài đặt của bạn. Bạn có thể đổi cài đặt này ở mục Tôi.</p>
        {err && <p role="alert" className="text-body text-destructive">{err}</p>}
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={goBack}>Quay lại</Button>
          <Button onClick={() => void proceed()} disabled={busy}>Tôi đã đủ 18 tuổi, tiếp tục</Button>
        </div>
      </EmptyState>
    </div>
  )
}
