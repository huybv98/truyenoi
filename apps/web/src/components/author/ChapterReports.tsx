'use client'

import { Check, PencilSimple } from '@phosphor-icons/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { z } from 'zod'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import type { AuthorChapterReport } from '@truyenoi/api/types'
import { reasonLabel } from '@truyenoi/api/chapter-report'
import { cn } from '@/lib/utils'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { Button } from '@/components/ui/button'

const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })

// Open "Báo lỗi chương" reports on the owner's story. "Đã sửa" closes every report of that chapter; readers are not told.
// highlight: the chapter a notification linked to (?baoloi=).
export function ChapterReports({ reports, highlight }: { reports: AuthorChapterReport[]; highlight?: string }) {
  const router = useRouter()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (reports.length === 0) return null

  async function close(chapterId: string) {
    setBusy(true)
    try {
      await apiFetch(`/api/v1/author/chapters/${chapterId}/reports/close`, z.undefined(), { method: 'POST' })
      toast('Đã đóng báo lỗi')
    } catch (e) {
      // 409: a moderator closed them first; the refresh shows that.
      toast(e instanceof ApiClientError ? e.message : TOAST_FAILED, 'error')
    } finally {
      setBusy(false)
      router.refresh()
    }
  }

  return (
    <section aria-labelledby="chapter-reports-h" className="pt-5">
      <h2 id="chapter-reports-h" className="pb-2 text-base font-bold">Báo lỗi chương ({reports.length})</h2>
      <ul className="grid rounded-2xl border border-line bg-sf px-3.5 shadow-3">
        {reports.map((r) => (
          <li key={r.chapterId} data-testid="chapter-report" className={cn('flex flex-wrap items-start justify-between gap-3 border-t border-bd py-3 first:border-t-0', highlight === r.chapterId && '-mx-3.5 rounded-xl bg-acs px-3.5')}>
            <div className="min-w-0 flex-1">
              <b className="block truncate font-semibold">Chương {r.n}: {r.title}</b>
              <div className="text-xs text-mu">{r.reportCount} lượt báo · gần nhất {day(r.lastReportedAt)}</div>
              <ul className="mt-1 grid gap-0.5 text-body">
                {r.items.slice(0, 5).map((x, i) => <li key={i}>{reasonLabel(x.reason)}{x.note && <span className="text-mu">: {x.note}</span>}</li>)}
              </ul>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button asChild size="sm" variant="outline"><Link href={`/tac-gia/chuong/${r.chapterId}/sua`}><PencilSimple size={14} aria-hidden />Sửa chương</Link></Button>
              <Button type="button" size="sm" disabled={busy} aria-label={`Đã sửa chương ${r.n}`} onClick={() => void close(r.chapterId)}><Check size={14} aria-hidden />Đã sửa</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
