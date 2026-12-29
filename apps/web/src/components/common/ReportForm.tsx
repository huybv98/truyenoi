'use client'

import { useId, useState } from 'react'
import { z } from 'zod'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { NOTE_MAX } from '@truyenoi/api/chapter-report'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

// One reason and an optional note, POSTed to `url`; `sent` then takes the form's place. onExpired: the session is gone (401);
// without it that answer shows like any other error.
export function ReportForm({ url, question, reasons, example, submitLabel, sent, onExpired }: {
  url: string; question: string; reasons: { value: string; label: string }[]; example?: string; submitLabel: string; sent: string; onExpired?: () => void
}) {
  const id = useId()
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  if (done) return <p role="status" className="text-body">{sent}</p>

  async function submit() {
    if (!reason) { setErr('Chọn một lý do'); return }
    setBusy(true)
    setErr('')
    try {
      await apiFetch(url, z.undefined(), { method: 'POST', body: JSON.stringify({ reason, note: note.trim() || null }) })
      setDone(true)
    } catch (e) {
      if (onExpired && e instanceof ApiClientError && e.status === 401) onExpired()
      else setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra')
    } finally { setBusy(false) }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="grid gap-2">
      <fieldset className="grid">
        <legend className="mb-1 text-body text-mu">{question}</legend>
        {reasons.map((r) => (
          <label key={r.value} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm md:min-h-9 md:pointer-coarse:min-h-11">
            <input type="radio" name={`${id}-reason`} value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="size-4 accent-ac" />
            {r.label}
          </label>
        ))}
      </fieldset>
      <Label htmlFor={`${id}-note`}>Ghi chú <span className="font-normal text-mu">(không bắt buộc)</span></Label>
      <Textarea id={`${id}-note`} rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder={example} />
      {err && <p role="alert" className="text-body text-destructive">{err}</p>}
      <Button type="submit" disabled={busy}>{submitLabel}</Button>
    </form>
  )
}
