'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { apiFetch } from '@truyenoi/api/client'
import { meSettingsSchema } from '@truyenoi/api/schemas'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

// "Hiện truyện 18+" (spec 2026-12-13-pwa-18), saved per account. Turning it on asks the user to confirm their age; turning it
// off needs no question. The switch moves only once the server has saved, so a failed save never shows the wrong state.
export function AdultSetting({ initial }: { initial: boolean }) {
  const router = useRouter()
  const toast = useToast()
  const [on, setOn] = useState(initial)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  async function save(next: boolean) {
    setBusy(true)
    try {
      await apiFetch('/api/v1/me/settings', meSettingsSchema, { method: 'PUT', body: JSON.stringify({ showAdult: next }) })
      setOn(next)
      setConfirming(false)
      router.refresh()
    } catch (e) {
      toast(e instanceof Error ? e.message : TOAST_FAILED, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="noi-dung" className="mt-4 rounded-2xl border border-line bg-sf p-4 shadow-3">
      <h2 id="noi-dung" className="mb-1 text-base font-bold">Nội dung</h2>
      {/* The label spans the row, so the whole row is the touch target, not just the small switch. */}
      <div className="flex min-h-12 items-center justify-between gap-3">
        <Label htmlFor="hien-truyen-18" className="grid flex-1 gap-0.5 py-1 font-normal">
          <span className="text-base">Hiện truyện 18+</span>
          <span className="text-xs text-mu">Truyện có nội dung người lớn hiện trong danh sách, kèm nhãn 18+.</span>
        </Label>
        <Switch id="hien-truyen-18" checked={on} disabled={busy} onCheckedChange={(c) => (c ? setConfirming(true) : void save(false))} />
      </div>
      <Dialog open={confirming} onOpenChange={(o) => { if (!o) setConfirming(false) }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Hiện truyện 18+?</DialogTitle>
            <DialogDescription>Truyện 18+ có nội dung dành cho người từ 18 tuổi trở lên. Bạn có thể tắt lại bất cứ lúc nào.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>Hủy</Button>
            <Button onClick={() => void save(true)} disabled={busy}>Tôi đã đủ 18 tuổi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
