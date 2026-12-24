'use client'

import { Star } from '@phosphor-icons/react/dist/ssr'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { REVIEW_MAX } from '@truyenoi/api/review'
import type { Review } from '@truyenoi/api/types'

// Mounted afresh for each opening (the parent changes its key), so the fields always start from the saved review.
export function ReviewForm({ open, onOpenChange, initial, onSubmit }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initial: Review | null
  // Resolves to an error to show in the form, or null when the review was saved.
  onSubmit: (stars: number, body: string) => Promise<string | null>
}) {
  const [stars, setStars] = useState(initial?.stars ?? 0)
  const [body, setBody] = useState(initial?.body ?? '')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    if (stars === 0 || sending) return
    setSending(true)
    setError(null)
    try { setError(await onSubmit(stars, body.trim())) } finally { setSending(false) }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial ? 'Sửa đánh giá' : 'Chấm điểm truyện'}</DialogTitle>
          <DialogDescription>Chọn số sao, nhận xét nếu muốn.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); void send() }} className="grid gap-3">
          <div role="group" aria-label="Số sao" className="flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n} type="button" aria-label={`${n} sao`} aria-pressed={stars === n} onClick={() => setStars(n)}
                className="inline-flex size-11 items-center justify-center rounded-lg text-ac focus-visible:outline-2 focus-visible:outline-ac"
              >
                <Star size={28} weight={n <= stars ? 'fill' : 'regular'} aria-hidden />
              </button>
            ))}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="review-body">Nhận xét (không bắt buộc)</Label>
            <Textarea id="review-body" value={body} maxLength={REVIEW_MAX} rows={4} onChange={(e) => setBody(e.target.value)} />
            {body.length > REVIEW_MAX - 200 && <div className="text-right text-xs text-mu tabular-nums">{body.length}/{REVIEW_MAX}</div>}
          </div>
          {error && <p role="status" className="text-body text-ac">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
            <Button type="submit" disabled={stars === 0 || sending}>Gửi đánh giá</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
