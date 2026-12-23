'use client'

import { useState } from 'react'
import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errText } from './uploadFile'

// Deleting a story cannot be undone, so the title must be typed (compared after trim). url is the DELETE endpoint:
// the admin's or the author area's. onDone runs after the 204.
export function DeleteStoryDialog({ title, url, onClose, onDone }: { title: string; url: string; onClose: () => void; onDone: () => void }) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function remove() {
    setBusy(true); setErr('')
    try { await apiFetch(url, z.undefined(), { method: 'DELETE' }); onDone() } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Xóa “{title}”?</DialogTitle>
          <DialogDescription>Truyện, mọi chương, bình luận, đánh giá và tệp của nó bị xóa hẳn, không khôi phục được.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="delete-story-name">Gõ đúng tên truyện để xác nhận</Label>
          <Input id="delete-story-name" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
        </div>
        {err && <p role="alert" className="text-body text-destructive">{err}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button variant="destructive" disabled={busy || typed.trim() !== title} onClick={() => void remove()}>Xóa truyện</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
