'use client'

import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

// name is what the reject dialog calls the row; cells are rendered by the server page, one per column.
export interface QueueRow { id: string; name: string; cells: ReactNode[] }

const HEAD = 'bg-sf2 px-3 py-2.5 font-semibold first:rounded-tl-xl'

// One table for both queues (pending stories, author applications): each row is approved, or rejected with a reason,
// through POST {base}/{id}/approve | reject.
// pager renders under the table (QueuePager), so the server page keeps owning the URL.
export function ModerationQueue({ title, empty, base, columns, rows, pager }: { title: string; empty: string; base: string; columns: string[]; rows: QueueRow[]; pager?: ReactNode }) {
  const router = useRouter()
  // Decided rows hide at once; router.refresh() then brings the server's list.
  const [done, setDone] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [rejecting, setRejecting] = useState<QueueRow | null>(null)
  const [note, setNote] = useState('')
  const [noteErr, setNoteErr] = useState('')
  const shown = rows.filter((r) => !done.has(r.id))
  const headId = `${base.replace(/\W+/g, '-')}-h`

  async function decide(row: QueueRow, action: 'approve' | 'reject', onError: (m: string) => void) {
    setBusy(true)
    try {
      await apiFetch(`${base}/${encodeURIComponent(row.id)}/${action}`, z.undefined(), { method: 'POST', ...(action === 'reject' && { body: JSON.stringify({ note }) }) })
      setDone((s) => new Set(s).add(row.id))
      setRejecting(null)
      router.refresh()
    } catch (e) { onError(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusy(false) }
  }
  const openReject = (row: QueueRow) => { setRejecting(row); setNote(''); setNoteErr('') }
  function reject() {
    if (!rejecting) return
    if (!note.trim()) { setNoteErr('Nhập lý do từ chối'); return }
    void decide(rejecting, 'reject', setNoteErr)
  }

  return (
    <section className="mt-5" aria-labelledby={headId}>
      <h2 id={headId} className="pb-2 text-base font-bold">{title}</h2>
      {err && <p role="alert" className="pb-2 text-body text-destructive">{err}</p>}
      {shown.length === 0 ? <p className="text-sm text-mu">{empty}</p> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-sf p-2 shadow-3">
          <table className="w-full min-w-[640px] border-collapse text-left text-body whitespace-nowrap">
            <thead><tr className="text-mu">{columns.map((c) => <th key={c} className={HEAD}>{c}</th>)}<th className="rounded-tr-xl bg-sf2 px-3 py-2.5" /></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} data-testid="moderation-row" className="border-t border-bd align-top">
                  {r.cells.map((c, i) => <td key={columns[i]} className="px-3 py-2">{c}</td>)}
                  <td className="px-3 py-2">
                    <Button size="sm" disabled={busy} onClick={() => { setErr(''); void decide(r, 'approve', setErr) }}>Duyệt</Button>{' '}
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => openReject(r)}>Từ chối</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pager}
      <Dialog open={rejecting !== null} onOpenChange={(o) => { if (!o) setRejecting(null) }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Từ chối “{rejecting?.name}”?</DialogTitle>
            <DialogDescription>Lý do được gửi cho người dùng trong thông báo.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor={`${headId}-note`}>Lý do từ chối</Label>
            <Textarea id={`${headId}-note`} value={note} maxLength={500} aria-invalid={noteErr !== ''} onChange={(e) => setNote(e.target.value)} />
            {noteErr && <p role="alert" className="text-body text-destructive">{noteErr}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>Hủy</Button>
            <Button variant="destructive" onClick={reject} disabled={busy}>Từ chối</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
