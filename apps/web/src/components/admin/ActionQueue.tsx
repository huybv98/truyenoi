'use client'

import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'

// path is the row's part of the URL below base, already encoded; name is what the confirm dialog calls the row.
// quickLabel renames the harmless action for this row; confirm replaces the table's confirmed one; noConfirm leaves the row without any.
// ban adds a second confirmed one, a PUT to its own url.
export interface ActionRow { id: string; path: string; name: string; cells: ReactNode[]; quickLabel?: string; confirm?: ConfirmAction; noConfirm?: boolean; ban?: BanAction }
interface QuickAction { action: string; label: string }
// mute adds the "lock the writer's comments" box and sends { mute } as the body. The endpoint then wants a body for every row,
// so a row whose own action has no box sends {}.
interface ConfirmAction extends QuickAction { description: string; mute?: boolean }

interface BanAction { url: string; label: string; description: string }

const HEAD = 'bg-sf2 px-3 py-2.5 font-semibold first:rounded-tl-xl'

// The reports and copyright-claim tables: a harmless action runs at once, the one that deletes or takes down asks first.
// Both POST {base}/{path}/{action}.
export function ActionQueue({ title, empty, base, columns, rows, testId, quick, confirm, pager }: {
  title: string; empty: string; base: string; columns: string[]; rows: ActionRow[]; testId: string; quick: QuickAction; confirm: ConfirmAction; pager?: ReactNode
}) {
  const router = useRouter()
  // Handled rows hide at once; router.refresh() then brings the server's list.
  const [done, setDone] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [asking, setAsking] = useState<{ row: ActionRow; ban?: BanAction } | null>(null)
  const [mute, setMute] = useState(false)
  const [askErr, setAskErr] = useState('')
  const shown = rows.filter((r) => !done.has(r.id))
  const headId = `${base.replace(/\W+/g, '-')}-h`

  async function run(row: ActionRow, url: string, init: { method: 'POST' | 'PUT'; body?: string }, onError: (m: string) => void) {
    setBusy(true)
    try {
      await apiFetch(url, z.undefined(), init)
      setDone((s) => new Set(s).add(row.id))
      setAsking(null)
      router.refresh()
    } catch (e) { onError(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusy(false) }
  }
  // What the open dialog asks about.
  const action = asking?.row.confirm ?? confirm
  const asked: Omit<ConfirmAction, 'action'> = asking?.ban ?? action
  const ask = (row: ActionRow, ban?: BanAction) => { setAsking({ row, ban }); setMute(false); setAskErr('') }
  function go() {
    if (!asking) return
    const { row, ban } = asking
    if (ban) void run(row, ban.url, { method: 'PUT' }, setAskErr)
    else void run(row, `${base}/${row.path}/${action.action}`, { method: 'POST', ...(confirm.mute && { body: JSON.stringify(action.mute ? { mute } : {}) }) }, setAskErr)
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
                <tr key={r.id} data-testid={testId} className="border-t border-bd align-top">
                  {r.cells.map((c, i) => <td key={columns[i]} className="px-3 py-2">{c}</td>)}
                  <td className="px-3 py-2">
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => { setErr(''); void run(r, `${base}/${r.path}/${quick.action}`, { method: 'POST' }, setErr) }}>{r.quickLabel ?? quick.label}</Button>
                    {!r.noConfirm && <>{' '}<Button variant="destructive" size="sm" disabled={busy} onClick={() => ask(r)}>{(r.confirm ?? confirm).label}</Button></>}
                    {r.ban && <>{' '}<Button variant="destructive" size="sm" disabled={busy} onClick={() => ask(r, r.ban)}>{r.ban.label}</Button></>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pager}
      <Dialog open={asking !== null} onOpenChange={(o) => { if (!o) setAsking(null) }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{asked.label} “{asking?.row.name}”?</DialogTitle>
            <DialogDescription>{asked.description}</DialogDescription>
          </DialogHeader>
          {asked.mute && (
            <div className="flex min-h-11 items-center gap-2.5">
              <Checkbox id={`${headId}-mute`} checked={mute} onCheckedChange={(v) => setMute(v === true)} />
              <Label htmlFor={`${headId}-mute`} className="min-h-11">Khóa bình luận của người viết 7 ngày</Label>
            </div>
          )}
          {askErr && <p role="alert" className="text-body text-destructive">{askErr}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(null)}>Hủy</Button>
            <Button variant="destructive" disabled={busy} onClick={go}>{asked.label}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
