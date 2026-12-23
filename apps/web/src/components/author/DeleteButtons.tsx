'use client'

import { Trash } from '@phosphor-icons/react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DeleteStoryDialog } from './DeleteStoryDialog'
import { errText } from './uploadFile'

// The story management page's "Xóa truyện": once gone, back to the author dashboard.
export function DeleteStoryButton({ storyId, title }: { storyId: string; title: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="destructive" onClick={() => setOpen(true)}><Trash size={16} aria-hidden />Xóa truyện</Button>
      {open && <DeleteStoryDialog title={title} url={`/api/v1/author/stories/${encodeURIComponent(storyId)}`} onClose={() => setOpen(false)} onDone={() => { router.push('/tac-gia'); router.refresh() }} />}
    </>
  )
}

// One chapter, after a plain confirm: the story's chapter count and readers' notifications follow on the server.
export function DeleteChapterButton({ chapterId, label }: { chapterId: string; label: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function remove() {
    setBusy(true); setErr('')
    try {
      await apiFetch(`/api/v1/author/chapters/${encodeURIComponent(chapterId)}`, z.undefined(), { method: 'DELETE' })
      setOpen(false)
      router.refresh()
    } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  return (
    <>
      <Button size="sm" variant="outline" aria-label={`Xóa ${label}`} onClick={() => { setOpen(true); setErr('') }}><Trash size={14} aria-hidden />Xóa</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Xóa {label}?</DialogTitle>
            <DialogDescription>Chương, trang ảnh và audio của nó bị xóa hẳn, không khôi phục được. Bình luận về chương vẫn giữ trong truyện.</DialogDescription>
          </DialogHeader>
          {err && <p role="alert" className="text-body text-destructive">{err}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button variant="destructive" disabled={busy} onClick={() => void remove()}>Xóa chương</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
