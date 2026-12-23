'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { z } from 'zod'
import { apiFetch } from '@truyenoi/api/client'
import type { ChapterReportReason } from '@truyenoi/api/types'
import { CHAPTER_REPORT_REASONS, NOTE_MAX } from '@truyenoi/api/chapter-report'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

// "Báo lỗi chương" in the text, comic and listen views. The owner is told; the report stays open until they close it.
export function ChapterReportForm({ slug, n, isLoggedIn }: { slug: string; n: number; isLoggedIn: boolean }) {
  const [reason, setReason] = useState<ChapterReportReason | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)
  const next = usePathname()

  if (!isLoggedIn) {
    return <p className="text-body">Đăng nhập để báo lỗi chương. <Link href={`/dang-nhap?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center text-ac underline focus-visible:outline-2 focus-visible:outline-ac">Đăng nhập</Link></p>
  }
  if (sent) return <p role="status" className="text-body">Đã gửi báo lỗi chương {n}. Cảm ơn bạn, tác giả sẽ xem và sửa.</p>

  async function submit() {
    if (!reason) { setErr('Chọn một lý do'); return }
    setBusy(true)
    setErr('')
    try {
      await apiFetch(`/api/v1/stories/${slug}/chapters/${n}/reports`, z.undefined(), { method: 'POST', body: JSON.stringify({ reason, note: note.trim() || null }) })
      setSent(true)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Có lỗi xảy ra') } finally { setBusy(false) }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="grid gap-2">
      <fieldset className="grid">
        <legend className="mb-1 text-body text-mu">Chương {n} gặp lỗi gì?</legend>
        {CHAPTER_REPORT_REASONS.map((r) => (
          <label key={r.value} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm md:min-h-9 md:pointer-coarse:min-h-11">
            <input type="radio" name="chapter-report-reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="size-4 accent-ac" />
            {r.label}
          </label>
        ))}
      </fieldset>
      <Label htmlFor="chapter-report-note">Ghi chú <span className="font-normal text-mu">(không bắt buộc)</span></Label>
      <Textarea id="chapter-report-note" rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: đoạn 3 lặp lại đoạn 2" />
      {err && <p role="alert" className="text-body text-destructive">{err}</p>}
      <Button type="submit" disabled={busy}>Gửi báo lỗi</Button>
    </form>
  )
}
