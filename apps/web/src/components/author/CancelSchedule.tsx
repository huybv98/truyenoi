'use client'

import { CalendarX } from '@phosphor-icons/react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ApiClientError, apiFetch } from '@truyenoi/api/client'
import { authorChapterSchema } from '@truyenoi/api/schemas'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { Button } from '@/components/ui/button'

// Returns a scheduled chapter to draft from the story's chapter list.
export function CancelSchedule({ chapterId }: { chapterId: string }) {
  const router = useRouter()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  async function cancel() {
    setBusy(true)
    try {
      await apiFetch(`/api/v1/author/chapters/${chapterId}/schedule`, authorChapterSchema, { method: 'DELETE' })
      toast('Đã hủy hẹn, chương về nháp')
      router.refresh()
    } catch (e) {
      // 409 means the chapter went live just before the click; its message says so.
      toast(e instanceof ApiClientError ? e.message : TOAST_FAILED, 'error')
      router.refresh()
    } finally {
      setBusy(false)
    }
  }
  return <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void cancel()}><CalendarX size={14} aria-hidden />Hủy hẹn</Button>
}
