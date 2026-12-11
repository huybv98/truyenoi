'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { AdminUser, Role } from '@/lib/api/types'
import { apiFetch } from '@/lib/api/client'
import { adminUserSchema } from '@/lib/api/schemas'
import { DEFAULT_AUDIO_LIMIT, DEFAULT_IMAGE_LIMIT, bytesToGbInput, formatGb, quotaChange } from '@/lib/admin'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const ROLE: Record<Role, string> = { reader: 'Độc giả', author: 'Tác giả', mod: 'Điều hành viên', admin: 'Quản trị viên' }
const BTN = 'min-h-11 md:min-h-8 md:pointer-coarse:min-h-11'
const gbText = (b: number | null) => (b === null ? 'mặc định' : formatGb(b))
const patch = (id: string, body: object) => apiFetch(`/api/v1/admin/users/${encodeURIComponent(id)}`, adminUserSchema, { method: 'PATCH', body: JSON.stringify(body) })

function QuotaDialog({ user, onClose, onSaved }: { user: AdminUser; onClose: () => void; onSaved: (u: AdminUser) => void }) {
  const [init] = useState({ image: bytesToGbInput(user.imageQuotaBytes), audio: bytesToGbInput(user.audioQuotaBytes) })
  const [image, setImage] = useState(init.image)
  const [audio, setAudio] = useState(init.audio)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function save() {
    const i = quotaChange(init.image, image), a = quotaChange(init.audio, audio)
    if (i === 'invalid' || a === 'invalid') { setErr('Nhập số GB từ 0 đến 1024, chỉ gồm chữ số và dấu phẩy hoặc chấm (để trống nếu dùng mặc định)'); return }
    if (i === undefined && a === undefined) { onClose(); return }
    setBusy(true); setErr('')
    try { onSaved(await patch(user.id, { ...(i !== undefined && { imageQuotaBytes: i }), ...(a !== undefined && { audioQuotaBytes: a }) })); onClose() } catch (e) { setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusy(false) }
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader><DialogTitle>Hạn mức của {user.name}</DialogTitle><DialogDescription>Để trống để dùng mặc định (ảnh {formatGb(DEFAULT_IMAGE_LIMIT)}, audio {formatGb(DEFAULT_AUDIO_LIMIT)}).</DialogDescription></DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5"><Label htmlFor="q-image">Ảnh (GB)</Label><Input id="q-image" inputMode="decimal" className="min-h-11 md:min-h-8 md:pointer-coarse:min-h-11" value={image} onChange={(e) => setImage(e.target.value)} placeholder="mặc định" /></div>
          <div className="grid gap-1.5"><Label htmlFor="q-audio">Audio (GB)</Label><Input id="q-audio" inputMode="decimal" className="min-h-11 md:min-h-8 md:pointer-coarse:min-h-11" value={audio} onChange={(e) => setAudio(e.target.value)} placeholder="mặc định" /></div>
          {err && <p role="alert" className="text-[13px] text-destructive">{err}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" className={BTN} onClick={onClose}>Hủy</Button>
          <Button className={BTN} onClick={save} disabled={busy}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function UsersTable({ initial, viewerId, page, total, pageSize, hasMore }: { initial: AdminUser[]; viewerId: string; page: number; total: number; pageSize: number; hasMore: boolean }) {
  const [items, setItems] = useState(initial)
  // router.refresh() hands down a new array; adopt it so the table never shows stale rows.
  const [src, setSrc] = useState(initial)
  if (src !== initial) { setSrc(initial); setItems(initial) }
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [err, setErr] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const replace = (u: AdminUser) => setItems((xs) => xs.map((x) => (x.id === u.id ? u : x)))
  async function toggle(u: AdminUser) {
    setBusyId(u.id); setErr('')
    try { replace(await patch(u.id, { role: u.role === 'author' ? 'reader' : 'author' })) } catch (e) { setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusyId(null) }
  }
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <section className="mt-5" aria-labelledby="users-h">
      <h2 id="users-h" className="px-4 pb-2 text-base font-bold">Người dùng</h2>
      {err && <p role="alert" className="px-4 pb-2 text-[13px] text-destructive">{err}</p>}
      <div className="overflow-x-auto px-4">
        <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
          <thead><tr className="border-b border-bd text-mu"><th className="py-2 pr-3 font-medium">Tên</th><th className="py-2 pr-3 font-medium">Email</th><th className="py-2 pr-3 font-medium">Vai trò</th><th className="py-2 pr-3 font-medium">Hạn mức (Ảnh · Audio)</th><th className="py-2" /></tr></thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id} data-testid="admin-user" className="border-b border-bd">
                <td className="py-2 pr-3">{u.name}</td><td className="py-2 pr-3 text-mu">{u.email}</td><td className="py-2 pr-3">{ROLE[u.role]}</td>
                <td className="py-2 pr-3 whitespace-nowrap">
                  <Button variant="ghost" size="sm" className={BTN} aria-label={`Ảnh ${gbText(u.imageQuotaBytes)} · Audio ${gbText(u.audioQuotaBytes)}. Sửa hạn mức của ${u.name}`} onClick={() => setEditing(u)}>Ảnh {gbText(u.imageQuotaBytes)} · Audio {gbText(u.audioQuotaBytes)}</Button>
                </td>
                <td className="py-2 whitespace-nowrap">
                  {/* The server refuses a role change on your own account, so the toggle is not offered. */}
                  {u.id !== viewerId && (u.role === 'reader' || u.role === 'author') && (
                    <Button variant="outline" size="sm" className={BTN} disabled={busyId === u.id} onClick={() => toggle(u)}>{u.role === 'author' ? 'Thu quyền tác giả' : 'Cấp quyền tác giả'}</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Phân trang người dùng" className="flex items-center justify-between px-4 pt-3 text-[13px]">
          {page > 1 ? <Button asChild variant="outline" size="sm" className={BTN}><Link href={`/quan-tri?trang=${page - 1}`}>Trước</Link></Button> : <span />}
          <span className="text-mu">Trang {page} / {pages}</span>
          {hasMore ? <Button asChild variant="outline" size="sm" className={BTN}><Link href={`/quan-tri?trang=${page + 1}`}>Sau</Link></Button> : <span />}
        </nav>
      )}
      {editing && <QuotaDialog user={editing} onClose={() => setEditing(null)} onSaved={replace} />}
    </section>
  )
}
