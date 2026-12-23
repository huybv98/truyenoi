'use client'

/* eslint-disable @next/next/no-img-element -- images are unoptimized by project rule */
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { AdminStory } from '@truyenoi/api/types'
import { apiFetch } from '@truyenoi/api/client'
import { adminStorySchema } from '@truyenoi/api/schemas'
import { compressImage } from '@/components/author/compress'
import { errText, uploadFile } from '@/components/author/uploadFile'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// Sets or removes a story's home carousel banner. The picture is cut to 3:1 and compressed here, uploaded under the story
// (its owner pays), then attached by PATCH; the server checks type, size, quota and ratio again.
export function BannerDialog({ story, onClose }: { story: AdminStory; onClose: () => void }) {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function save(bannerKey: string | null) {
    await apiFetch(`/api/v1/admin/stories/${encodeURIComponent(story.id)}`, adminStorySchema, { method: 'PATCH', body: JSON.stringify({ bannerKey }) })
    router.refresh()
    onClose()
  }
  async function run(work: () => Promise<void>) {
    setBusy(true); setErr('')
    try { await work() } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  // Quota is the owner's and only the server knows it, so the client lets the presign answer.
  const upload = () => run(async () => { if (file) await save(await uploadFile('banner', await compressImage(file, 'banner'), Number.POSITIVE_INFINITY, story.id)) })

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Banner của “{story.title}”</DialogTitle>
          <DialogDescription>Ảnh hiện ở băng chuyền trang chủ khi truyện được BTV đề cử. Ảnh được cắt giữa về tỉ lệ 3:1, tối đa 1MB.</DialogDescription>
        </DialogHeader>
        {story.bannerUrl
          ? <img src={story.bannerUrl} alt={`Banner hiện tại của ${story.title}`} width={1500} height={500} className="aspect-[3/1] w-full rounded-lg bg-sf2 object-cover" />
          : <p className="text-body text-mu">Truyện chưa có banner.</p>}
        <div className="grid gap-1.5">
          <Label htmlFor="banner-file">Ảnh mới</Label>
          <Input id="banner-file" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        {err && <p role="alert" className="text-body text-destructive">{err}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          {story.bannerUrl && <Button variant="destructive" disabled={busy} onClick={() => run(() => save(null))}>Gỡ banner</Button>}
          <Button disabled={busy || !file} onClick={upload}>Tải lên</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
