'use client'

import { ArrowDown, ArrowUp } from '@phosphor-icons/react'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import type { Genre } from '@/lib/api/types'
import { apiFetch } from '@/lib/api/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const genreSchema = z.object({ slug: z.string(), name: z.string() })
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra')
const path = (slug: string) => `/api/v1/admin/genres/${encodeURIComponent(slug)}`

type Asking = { kind: 'rename' | 'delete'; genre: Genre } | null

// Add, rename, reorder and delete genres (/quan-tri/the-loai). Every change goes to the API and then refreshes the server page,
// so the list always ends up as stored; a move shows at once and a failure puts the server's order back.
export function GenresManager({ initial }: { initial: Genre[] }) {
  const router = useRouter()
  const [items, setItems] = useState(initial)
  // router.refresh() hands down a new array; adopt it.
  const [src, setSrc] = useState(initial)
  if (src !== initial) { setSrc(initial); setItems(initial) }
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [name, setName] = useState('')
  const [asking, setAsking] = useState<Asking>(null)
  const [newName, setNewName] = useState('')
  const [askErr, setAskErr] = useState('')

  async function run(call: () => Promise<unknown>, onError: (m: string) => void): Promise<boolean> {
    setBusy(true)
    try { await call(); router.refresh(); return true } catch (e) { onError(errText(e)); return false } finally { setBusy(false) }
  }

  async function move(i: number, by: -1 | 1) {
    const next = [...items]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    setErr('')
    // Not optimistic: the list shows the new order only once it is saved, so a reload right after cannot undo what was shown.
    if (await run(() => apiFetch('/api/v1/admin/genres', z.undefined(), { method: 'PUT', body: JSON.stringify({ slugs: next.map((g) => g.slug) }) }), setErr)) setItems(next)
  }

  async function add(e: FormEvent) {
    e.preventDefault(); setErr('')
    if (await run(() => apiFetch('/api/v1/admin/genres', genreSchema, { method: 'POST', body: JSON.stringify({ name }) }), setErr)) setName('')
  }

  async function confirm() {
    if (!asking) return
    setAskErr('')
    const ok = asking.kind === 'rename'
      ? await run(() => apiFetch(path(asking.genre.slug), genreSchema, { method: 'PATCH', body: JSON.stringify({ name: newName }) }), setAskErr)
      : await run(() => apiFetch(path(asking.genre.slug), z.undefined(), { method: 'DELETE' }), setAskErr)
    if (ok) setAsking(null)
  }

  const ask = (kind: 'rename' | 'delete', genre: Genre) => { setAsking({ kind, genre }); setNewName(genre.name); setAskErr('') }

  return (
    <section className="mt-4" aria-labelledby="genres-h">
      <h2 id="genres-h" className="sr-only">Danh sách thể loại</h2>
      <form onSubmit={add} className="flex items-end gap-2 pb-3">
        <div className="grid flex-1 gap-1.5 md:max-w-80">
          <Label htmlFor="genre-new">Tên thể loại mới</Label>
          <Input id="genre-new" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </div>
        <Button type="submit" disabled={busy || !name.trim()}>Thêm</Button>
      </form>
      {err && <p role="alert" className="pb-2 text-body text-destructive">{err}</p>}
      <ol className="divide-y divide-bd rounded-2xl border border-line bg-sf shadow-3">
        {items.map((g, i) => (
          <li key={g.slug} data-testid="genre-row" className="flex flex-wrap items-center gap-2 px-3 py-2">
            <span className="w-6 text-right text-body text-mu tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1"><span className="font-semibold">{g.name}</span> <span className="text-xs text-mu">{g.slug}</span></span>
            <Button variant="ghost" size="icon" aria-label={`Đưa ${g.name} lên`} disabled={busy || i === 0} onClick={() => move(i, -1)}><ArrowUp aria-hidden /></Button>
            <Button variant="ghost" size="icon" aria-label={`Đưa ${g.name} xuống`} disabled={busy || i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown aria-hidden /></Button>
            <Button variant="outline" size="sm" aria-label={`Đổi tên ${g.name}`} onClick={() => ask('rename', g)}>Đổi tên</Button>
            <Button variant="destructive" size="sm" aria-label={`Xóa ${g.name}`} onClick={() => ask('delete', g)}>Xóa</Button>
          </li>
        ))}
      </ol>
      <Dialog open={asking !== null} onOpenChange={(o) => { if (!o) setAsking(null) }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{asking?.kind === 'rename' ? `Đổi tên “${asking.genre.name}”` : `Xóa thể loại “${asking?.genre.name}”?`}</DialogTitle>
            <DialogDescription>
              {asking?.kind === 'rename' ? 'Đường dẫn của thể loại giữ nguyên.' : 'Chỉ xóa được thể loại không còn truyện nào.'}
            </DialogDescription>
          </DialogHeader>
          {asking?.kind === 'rename' && (
            <div className="grid gap-1.5">
              <Label htmlFor="genre-rename">Tên mới</Label>
              <Input id="genre-rename" value={newName} maxLength={40} onChange={(e) => setNewName(e.target.value)} />
            </div>
          )}
          {askErr && <p role="alert" className="text-body text-destructive">{askErr}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(null)}>Hủy</Button>
            <Button variant={asking?.kind === 'delete' ? 'destructive' : 'default'} disabled={busy} onClick={confirm}>{asking?.kind === 'delete' ? 'Xóa' : 'Lưu'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
