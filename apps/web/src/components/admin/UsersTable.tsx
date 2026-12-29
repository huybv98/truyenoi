'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import type { AdminUser, Role } from '@truyenoi/api/types'
import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'
import { vnDateTime } from '@truyenoi/api/author-application'
import { adminUserSchema } from '@truyenoi/api/schemas'
import { BAN_DESCRIPTION, DEFAULT_AUDIO_LIMIT, DEFAULT_IMAGE_LIMIT, bytesToGbInput, formatGb, quotaChange } from '@/lib/admin'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const ROLE: Record<Role, string> = { reader: 'Độc giả', author: 'Tác giả', mod: 'Điều hành viên', admin: 'Quản trị viên' }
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
          <div className="grid gap-1.5"><Label htmlFor="q-image">Ảnh (GB)</Label><Input id="q-image" inputMode="decimal" value={image} onChange={(e) => setImage(e.target.value)} placeholder="mặc định" /></div>
          <div className="grid gap-1.5"><Label htmlFor="q-audio">Audio (GB)</Label><Input id="q-audio" inputMode="decimal" value={audio} onChange={(e) => setAudio(e.target.value)} placeholder="mặc định" /></div>
          {err && <p role="alert" className="text-body text-destructive">{err}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button onClick={save} disabled={busy}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const setBan = (id: string, method: 'PUT' | 'DELETE') => apiFetch(`/api/v1/admin/users/${encodeURIComponent(id)}/ban`, z.undefined(), { method })

function BanDialog({ user, onClose, onSaved }: { user: AdminUser; onClose: () => void; onSaved: (u: AdminUser) => void }) {
  const router = useRouter()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function ban() {
    setBusy(true); setErr('')
    try { await setBan(user.id, 'PUT'); onSaved({ ...user, bannedAt: new Date().toISOString() }); onClose(); router.refresh() } catch (e) { setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusy(false) }
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader><DialogTitle>Khóa tài khoản “{user.name}”?</DialogTitle><DialogDescription>{BAN_DESCRIPTION}</DialogDescription></DialogHeader>
        {err && <p role="alert" className="text-body text-destructive">{err}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button variant="destructive" onClick={ban} disabled={busy}>Khóa tài khoản</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// toolbar (the search form) and pager are server-rendered, so the URL stays the page's own.
// manage = false (a mod) leaves only the mute column: roles, quotas and bans are admin-only.
export function UsersTable({ initial, viewerId, pager, toolbar, manage = true }: { initial: AdminUser[]; viewerId: string; pager?: ReactNode; toolbar?: ReactNode; manage?: boolean }) {
  const [items, setItems] = useState(initial)
  // router.refresh() hands down a new array; adopt it so the table never shows stale rows.
  const [src, setSrc] = useState(initial)
  if (src !== initial) { setSrc(initial); setItems(initial) }
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [banning, setBanning] = useState<AdminUser | null>(null)
  const [err, setErr] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const replace = (u: AdminUser) => setItems((xs) => xs.map((x) => (x.id === u.id ? u : x)))
  async function toggle(u: AdminUser) {
    setBusyId(u.id); setErr('')
    try { replace(await patch(u.id, { role: u.role === 'author' ? 'reader' : 'author' })) } catch (e) { setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusyId(null) }
  }
  async function unmute(u: AdminUser) {
    setBusyId(u.id); setErr('')
    try {
      await apiFetch(`/api/v1/admin/users/${encodeURIComponent(u.id)}/mute`, z.undefined(), { method: 'DELETE' })
      replace({ ...u, mutedUntil: null })
    } catch (e) { setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusyId(null) }
  }
  async function unban(u: AdminUser) {
    setBusyId(u.id); setErr('')
    try { await setBan(u.id, 'DELETE'); replace({ ...u, bannedAt: null }) } catch (e) { setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusyId(null) }
  }
  return (
    <section className="mt-5" aria-labelledby="users-h">
      <h2 id="users-h" className="pb-2 text-base font-bold">Người dùng</h2>
      {toolbar}
      {err && <p role="alert" className="pb-2 text-body text-destructive">{err}</p>}
      <div className="overflow-x-auto rounded-2xl border border-line bg-sf p-2 shadow-3">
        <table className="w-full min-w-[640px] border-collapse text-left text-body whitespace-nowrap">
          <thead><tr className="text-mu"><th className="bg-sf2 px-3 py-2.5 font-semibold first:rounded-tl-xl">Tên</th><th className="bg-sf2 px-3 py-2.5 font-semibold first:rounded-tl-xl">Email</th><th className="bg-sf2 px-3 py-2.5 font-semibold first:rounded-tl-xl">Vai trò</th>{manage && <th className="bg-sf2 px-3 py-2.5 font-semibold first:rounded-tl-xl">Hạn mức (Ảnh · Audio)</th>}<th className="bg-sf2 px-3 py-2.5 font-semibold">Khóa bình luận đến</th><th className="rounded-tr-xl bg-sf2 px-3 py-2.5" /></tr></thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id} data-testid="admin-user" className="border-t border-bd">
                <td className="px-3 py-2">{u.name}{u.bannedAt && <div className="text-xs text-destructive">Đã khóa từ {vnDateTime(u.bannedAt)}</div>}</td><td className="px-3 py-2 text-mu">{u.email}</td><td className="px-3 py-2">{ROLE[u.role]}</td>
                {manage && <td className="px-3 py-2">
                  {/* -mx-3 cancels the button's own padding so the value lines up with the column header; the hover fill uses the cell padding. */}
                  {/* data-sentry-component here and below: Sentry notes the label of what was clicked, unless it is given this name. */}
                  <Button variant="ghost" size="sm" className="-mx-3" data-sentry-component="UserQuota" aria-label={`Ảnh ${gbText(u.imageQuotaBytes)} · Audio ${gbText(u.audioQuotaBytes)}. Sửa hạn mức của ${u.name}`} onClick={() => setEditing(u)}>Ảnh {gbText(u.imageQuotaBytes)} · Audio {gbText(u.audioQuotaBytes)}</Button>
                </td>}
                <td className="px-3 py-2">
                  {u.mutedUntil ? (
                    <span className="inline-flex items-center gap-2">
                      {vnDateTime(u.mutedUntil)}
                      <Button variant="outline" size="sm" disabled={busyId === u.id} data-sentry-component="UserUnmute" aria-label={`Gỡ khóa bình luận của ${u.name}`} onClick={() => unmute(u)}>Gỡ khóa</Button>
                    </span>
                  ) : <span className="text-mu">—</span>}
                </td>
                <td className="px-3 py-2">
                  {/* The server refuses a role change on your own account, so the toggle is not offered. */}
                  {manage && u.id !== viewerId && (u.role === 'reader' || u.role === 'author') && (
                    <Button variant="outline" size="sm" disabled={busyId === u.id} onClick={() => toggle(u)}>{u.role === 'author' ? 'Thu quyền tác giả' : 'Cấp quyền tác giả'}</Button>
                  )}
                  {/* Nor a ban of yourself or of another admin. An admin who was banned before the promotion can still be let in. */}
                  {manage && (u.bannedAt ? (
                    <>{' '}<Button variant="outline" size="sm" disabled={busyId === u.id} data-sentry-component="UserUnban" aria-label={`Mở khóa tài khoản của ${u.name}`} onClick={() => unban(u)}>Mở khóa</Button></>
                  ) : u.id !== viewerId && u.role !== 'admin' && (
                    <>{' '}<Button variant="destructive" size="sm" disabled={busyId === u.id} data-sentry-component="UserBan" aria-label={`Khóa tài khoản của ${u.name}`} onClick={() => setBanning(u)}>Khóa tài khoản</Button></>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pager}
      {editing && <QuotaDialog user={editing} onClose={() => setEditing(null)} onSaved={replace} />}
      {banning && <BanDialog user={banning} onClose={() => setBanning(null)} onSaved={replace} />}
    </section>
  )
}
