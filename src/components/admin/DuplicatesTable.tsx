'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { z } from 'zod'
import type { DuplicateCandidate } from '@/lib/api/types'
import { apiFetch } from '@/lib/api/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const BTN = 'min-h-11 md:min-h-8 md:pointer-coarse:min-h-11'
type Pending = { kind: 'merge' | 'delete'; item: DuplicateCandidate }

export function DuplicatesTable({ items }: { items: DuplicateCandidate[] }) {
  const router = useRouter()
  const [pending, setPending] = useState<Pending | null>(null)
  // The dialog keeps its wording while it animates closed; pending is already null by then.
  const [shown, setShown] = useState<Pending | null>(null)
  const ask = (p: Pending) => { setPending(p); setShown(p) }
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function confirm() {
    if (!pending) return
    const { kind, item } = pending
    setBusy(true); setErr('')
    try {
      const id = encodeURIComponent(item.story.id)
      if (kind === 'merge') await apiFetch(`/api/v1/admin/stories/${id}/merge`, z.undefined(), { method: 'POST', body: JSON.stringify({ intoId: item.duplicateOf.id }) })
      else await apiFetch(`/api/v1/admin/stories/${id}`, z.undefined(), { method: 'DELETE' })
      setPending(null); router.refresh()
    } catch (e) { setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusy(false) }
  }
  const close = () => { setPending(null); setErr('') }
  return (
    <section className="mt-5" aria-labelledby="dup-h">
      <h2 id="dup-h" className="px-4 pb-2 text-base font-bold">Truyện có thể bị trùng</h2>
      {items.length === 0 && <p className="px-4 text-sm text-mu">Không có truyện nào bị trùng.</p>}
      {items.length > 0 && (
        <div className="overflow-x-auto px-4">
          <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
            <thead><tr className="border-b border-bd text-mu"><th className="py-2 pr-3 font-medium">Truyện</th><th className="py-2 pr-3 font-medium">Người đăng</th><th className="py-2 pr-3 font-medium">Trùng với</th><th className="py-2" /></tr></thead>
            <tbody>
              {items.map((d) => (
                <tr key={d.story.id} data-testid="admin-duplicate" className="border-b border-bd">
                  <td className="py-2 pr-3"><Link href={`/truyen/${d.story.slug}`} className="inline-flex min-h-11 items-center font-medium focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11">{d.story.title}</Link></td>
                  <td className="py-2 pr-3 text-mu">{d.uploader}</td><td className="py-2 pr-3">{d.duplicateOf.title}</td>
                  <td className="py-2 whitespace-nowrap">
                    <Button variant="outline" size="sm" className={BTN} onClick={() => ask({ kind: 'merge', item: d })}>Gộp</Button>{' '}
                    <Button variant="outline" size="sm" className={BTN} onClick={() => ask({ kind: 'delete', item: d })}>Xóa</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={pending !== null} onOpenChange={(o) => { if (!o) close() }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{shown?.kind === 'merge' ? 'Gộp truyện trùng?' : 'Xóa truyện?'}</DialogTitle>
            <DialogDescription>
              {shown?.kind === 'merge' ? `“${shown.item.story.title}” sẽ bị xóa và gộp vào “${shown.item.duplicateOf.title}”.` : `“${shown?.item.story.title}” sẽ bị xóa vĩnh viễn.`} Không hoàn tác được.
            </DialogDescription>
          </DialogHeader>
          {err && <p role="alert" className="text-[13px] text-destructive">{err}</p>}
          <DialogFooter>
            <Button variant="outline" className={BTN} onClick={close}>Hủy</Button>
            <Button variant="destructive" className={BTN} onClick={confirm} disabled={busy}>{shown?.kind === 'merge' ? 'Gộp' : 'Xóa'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
