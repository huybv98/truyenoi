'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { z } from 'zod'
import type { AdminStory } from '@/lib/api/types'
import { apiFetch } from '@/lib/api/client'
import { adminStorySchema } from '@/lib/api/schemas'
import { AdultToggle } from '@/components/admin/AdultToggle'
import { BannerDialog } from '@/components/admin/BannerDialog'
import { Cover } from '@/components/story/Cover'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// takenDown: rejected by a copyright takedown (the server knows the note); only those offer "Khôi phục".
export interface AdminStoryRow { story: AdminStory; takenDown: boolean }

const HEAD = 'bg-sf2 px-3 py-2.5 font-semibold first:rounded-tl-xl'
const LINK = 'inline-flex min-h-11 items-center font-medium focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11'
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra')
const base = (id: string) => `/api/v1/admin/stories/${encodeURIComponent(id)}`

function statusText({ story, takenDown }: AdminStoryRow): string {
  if (takenDown) return 'Bị gỡ (bản quyền)'
  return { approved: 'Đã duyệt', pending: 'Chờ duyệt', rejected: 'Bị từ chối' }[story.moderation]
}

function EditorPickToggle({ story }: { story: AdminStory }) {
  const [on, setOn] = useState(story.editorPick)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function save(next: boolean) {
    setBusy(true); setErr('')
    try { setOn((await apiFetch(base(story.id), adminStorySchema, { method: 'PATCH', body: JSON.stringify({ editorPick: next }) })).editorPick) } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  return (
    // The cell is the 44px touch target; the box alone is too small to tap.
    <label className="flex min-h-11 cursor-pointer items-center gap-2 md:min-h-9 md:pointer-coarse:min-h-11">
      <Checkbox aria-label={`BTV đề cử: ${story.title}`} checked={on} disabled={busy} onCheckedChange={(x) => void save(x === true)} />
      {err && <span role="alert" className="text-body whitespace-normal text-destructive">{err}</span>}
    </label>
  )
}

// /quan-tri/truyen. Flags save in place; restore and delete refresh the server page so filters and counts stay right.
export function AdminStoriesTable({ rows }: { rows: AdminStoryRow[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [deleting, setDeleting] = useState<AdminStory | null>(null)
  const [typed, setTyped] = useState('')
  const [delErr, setDelErr] = useState('')
  const [banner, setBanner] = useState<AdminStory | null>(null)

  async function restore(s: AdminStory) {
    setBusy(true); setErr('')
    try { await apiFetch(`${base(s.id)}/restore`, z.undefined(), { method: 'POST' }); router.refresh() } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  async function remove() {
    if (!deleting) return
    setBusy(true); setDelErr('')
    try { await apiFetch(base(deleting.id), z.undefined(), { method: 'DELETE' }); setDeleting(null); router.refresh() } catch (e) { setDelErr(errText(e)) } finally { setBusy(false) }
  }

  if (!rows.length) return <p className="pt-3 text-sm text-mu">Không có truyện nào khớp bộ lọc.</p>
  return (
    <section className="mt-3" aria-label="Danh sách truyện">
      {err && <p role="alert" className="pb-2 text-body text-destructive">{err}</p>}
      <div className="overflow-x-auto rounded-2xl border border-line bg-sf p-2 shadow-3">
        <table className="w-full min-w-[900px] border-collapse text-left text-body whitespace-nowrap">
          <thead><tr className="text-mu">{['Bìa', 'Truyện', 'Tác giả', 'Số chương', 'Trạng thái', '18+', 'BTV đề cử', 'Banner'].map((c) => <th key={c} className={HEAD}>{c}</th>)}<th className="rounded-tr-xl bg-sf2 px-3 py-2.5" /></tr></thead>
          <tbody>
            {rows.map((r) => {
              const s = r.story
              return (
                <tr key={s.id} data-testid="admin-story" className="border-t border-bd align-middle">
                  <td className="px-3 py-2"><Cover src={s.coverUrl} className="w-10 rounded-md" /></td>
                  <td className="px-3 py-2"><Link href={`/truyen/${s.slug}`} className={LINK}>{s.title}</Link></td>
                  <td className="px-3 py-2">{s.author.name}</td>
                  <td className="px-3 py-2 tabular-nums">{s.chapterCount}</td>
                  <td className="px-3 py-2">{statusText(r)}</td>
                  <td className="px-3 py-2"><AdultToggle id={s.id} title={s.title} initial={s.adult} /></td>
                  <td className="px-3 py-2"><EditorPickToggle story={s} /></td>
                  <td className="px-3 py-2">
                    <Button variant="ghost" size="sm" aria-label={`${s.bannerUrl ? 'Đổi' : 'Đặt'} banner của ${s.title}`} onClick={() => setBanner(s)}>{s.bannerUrl ? 'Đổi' : 'Đặt'}</Button>
                  </td>
                  <td className="space-x-1.5 px-3 py-2">
                    <Button asChild variant="outline" size="sm"><Link href={`/tac-gia/truyen/${encodeURIComponent(s.id)}/sua`} aria-label={`Sửa ${s.title}`}>Sửa</Link></Button>
                    <Button asChild variant="outline" size="sm"><Link href={`/tac-gia/truyen/${encodeURIComponent(s.id)}/chuong`} aria-label={`Chương của ${s.title}`}>Chương</Link></Button>
                    {r.takenDown && <Button size="sm" disabled={busy} aria-label={`Khôi phục ${s.title}`} onClick={() => restore(s)}>Khôi phục</Button>}
                    <Button variant="destructive" size="sm" aria-label={`Xóa ${s.title}`} onClick={() => { setDeleting(s); setTyped(''); setDelErr('') }}>Xóa</Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {banner && <BannerDialog story={banner} onClose={() => setBanner(null)} />}
      <Dialog open={deleting !== null} onOpenChange={(o) => { if (!o) setDeleting(null) }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Xóa “{deleting?.title}”?</DialogTitle>
            <DialogDescription>Truyện, mọi chương, bình luận, đánh giá và tệp của nó bị xóa hẳn, không khôi phục được.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="delete-story-name">Gõ đúng tên truyện để xác nhận</Label>
            <Input id="delete-story-name" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
          </div>
          {delErr && <p role="alert" className="text-body text-destructive">{delErr}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>Hủy</Button>
            <Button variant="destructive" disabled={busy || typed.trim() !== deleting?.title} onClick={remove}>Xóa truyện</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
