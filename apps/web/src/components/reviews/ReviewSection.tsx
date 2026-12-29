'use client'

import { CaretRight, Star } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { z } from 'zod'
import { ReportUser } from '@/components/common/ReportButton'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { apiFetch, ApiClientError } from '@truyenoi/api/client'
import { reviewPrompt } from '@truyenoi/api/review'
import { reviewSchema } from '@truyenoi/api/schemas'
import type { Review, StoryDetail } from '@truyenoi/api/types'
import { ReviewForm } from './ReviewForm'
import { ReviewItem, reviewAction, useReviewReport } from './ReviewItem'

const SHOWN = 3

// reviews: the newest page from the server; the viewer's own review is shown on its own, so it is left out of the latest three.
// reviewTotal: how many the full list shows this viewer, which their blocks can make fewer than the story's ratingCount.
export function ReviewSection({ story, reviews, reviewTotal = story.ratingCount, now }: { story: StoryDetail; reviews: Review[]; reviewTotal?: number; now: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const toast = useToast()
  const viewer = story.viewer
  const login = () => router.push(`/dang-nhap?next=${encodeURIComponent(pathname)}`)
  const report = useReviewReport(viewer !== null, login)

  // The server value wins whenever it changes (router.refresh after a write); until then the local copy shows the write at once.
  const serverMine = viewer?.review ?? null
  const [src, setSrc] = useState(serverMine)
  const [mine, setMine] = useState(serverMine)
  if (src !== serverMine) { setSrc(serverMine); setMine(serverMine) }
  const [form, setForm] = useState({ open: false, key: 0 })
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const openForm = () => {
    if (!viewer) return login()
    setForm((f) => ({ open: true, key: f.key + 1 }))
  }

  const submit = async (stars: number, body: string): Promise<string | null> => {
    try {
      const r = await apiFetch(`/api/v1/me/reviews/${story.slug}`, reviewSchema, { method: 'PUT', body: JSON.stringify({ stars, body }) })
      setMine(r)
      setForm((f) => ({ ...f, open: false }))
      toast('Đã lưu đánh giá')
      router.refresh()
      return null
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 401) { login(); return null }
      // 400 and 403 carry a Vietnamese reason worth showing as is.
      return e instanceof ApiClientError ? e.message : 'Không gửi được đánh giá, vui lòng thử lại.'
    }
  }

  const remove = async () => {
    if (deleting) return
    setDeleting(true)
    try {
      await apiFetch(`/api/v1/me/reviews/${story.slug}`, z.undefined(), { method: 'DELETE' })
      setMine(null)
      setConfirming(false)
      toast('Đã xóa đánh giá')
      router.refresh()
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 401) login(); else toast(TOAST_FAILED, 'error')
    } finally { setDeleting(false) }
  }

  // src as well as mine: right after a delete the page's list may still hold the old review until the refresh lands.
  const others = reviews.filter((r) => r.id !== mine?.id && r.id !== src?.id).slice(0, SHOWN)
  const prompt = reviewPrompt(viewer)

  return (
    <section aria-labelledby="reviews-title" className="mt-6">
      <h2 id="reviews-title" className="text-base font-bold">
        Đánh giá <span className="font-normal text-mu">{story.ratingCount ? `★ ${story.rating.toFixed(1)} · ${story.ratingCount} lượt` : '· Chưa có lượt nào'}</span>
      </h2>
      {mine ? (
        <div data-testid="my-review" className="mt-2 rounded-2xl border border-line bg-sf px-3.5 pt-2.5 shadow-3">
          <div className="text-xs font-semibold text-mu">Đánh giá của bạn</div>
          <ReviewItem
            review={mine} now={now}
            actions={<>
              {viewer?.canReview && <button type="button" onClick={openForm} className={reviewAction}>Sửa</button>}
              <button type="button" onClick={() => setConfirming(true)} className={reviewAction}>Xóa</button>
            </>}
          />
        </div>
      ) : prompt === 'write' ? (
        <Button type="button" variant="outline" onClick={openForm} className="mt-2"><Star aria-hidden />Chấm điểm của bạn</Button>
      ) : prompt === 'read-first' ? (
        <p className="mt-2 text-body text-mu">Đọc ít nhất 1 chương để chấm điểm.</p>
      ) : null}
      <div>
        {others.map((r) => (
          <ReviewItem key={r.id} review={r} now={now} onReport={() => void report(r)} more={<ReportUser user={r.user} signedIn={viewer !== null} className={reviewAction} />} />
        ))}
      </div>
      {reviewTotal > SHOWN && (
        <Link href={`/truyen/${story.slug}/danh-gia`} className="inline-flex min-h-11 items-center gap-1 rounded-sm font-semibold text-ac focus-visible:outline-2 focus-visible:outline-ac">
          Xem tất cả {reviewTotal} đánh giá <CaretRight size={14} aria-hidden />
        </Link>
      )}
      <ReviewForm key={form.key} open={form.open} onOpenChange={(open) => setForm((f) => ({ ...f, open }))} initial={mine} onSubmit={submit} />
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent role="alertdialog" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Xóa đánh giá của bạn?</DialogTitle>
            <DialogDescription>Số sao và nhận xét của bạn sẽ bị gỡ khỏi truyện này.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>Hủy</Button>
            <Button type="button" variant="destructive" disabled={deleting} onClick={() => void remove()}>Xóa</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
