'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ReportUser } from '@/components/common/ReportButton'
import { CommentSkeleton } from '@/components/common/Skeleton'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { apiFetch, ApiClientError } from '@truyenoi/api/client'
import { paginated, reviewSchema } from '@truyenoi/api/schemas'
import type { Paginated, Review } from '@truyenoi/api/types'
import { ReviewItem, reviewAction, useReviewReport } from './ReviewItem'

const pageSchema = paginated(reviewSchema)

// Read-only list: writing a review happens on the story's info tab.
export function ReviewList({ slug, title, rating, total, initial, viewerId, now }: {
  slug: string; title: string; rating: number; total: number; initial: Paginated<Review>; viewerId: string | null; now: string
}) {
  const loggedIn = viewerId !== null
  const router = useRouter()
  const pathname = usePathname()
  const toast = useToast()
  const login = () => router.push(`/dang-nhap?next=${encodeURIComponent(pathname)}`)
  const report = useReviewReport(loggedIn, login)
  const [items, setItems] = useState(initial.items)
  const [more, setMore] = useState({ page: initial.page, hasMore: initial.hasMore })
  const [loading, setLoading] = useState(false)
  // A load still running when the page unmounts must not set state.
  const loadCtrl = useRef<AbortController | null>(null)
  useEffect(() => () => loadCtrl.current?.abort(), [])

  const loadMore = async () => {
    loadCtrl.current?.abort()
    const ac = new AbortController()
    loadCtrl.current = ac
    setLoading(true)
    try {
      const p = await apiFetch(`/api/v1/stories/${slug}/reviews?page=${more.page + 1}`, pageSchema, { signal: ac.signal })
      if (ac.signal.aborted) return
      // A review edited since page 1 moves up and would come back on a later page.
      setItems((l) => [...l, ...p.items.filter((x) => !l.some((y) => y.id === x.id))])
      setMore({ page: p.page, hasMore: p.hasMore })
    } catch (e) {
      if (ac.signal.aborted) return
      if (e instanceof ApiClientError && e.status === 401) login(); else toast(TOAST_FAILED, 'error')
    } finally {
      if (!ac.signal.aborted) setLoading(false)
    }
  }

  return (
    <div className="container-page pb-8">
      <div className="pt-4">
        <h1 className="text-xl font-extrabold tracking-tight">Đánh giá ({total})</h1>
        <div className="text-body text-mu">{title}{rating > 0 ? ` · ★ ${rating.toFixed(1)}` : ''}</div>
      </div>
      {items.length === 0 && <p className="py-6 text-mu">Chưa có đánh giá nào.</p>}
      {items.map((r) => (
        <ReviewItem
          key={r.id} review={r} now={now} onReport={() => void report(r)}
          more={r.user.id !== viewerId && <ReportUser user={r.user} signedIn={loggedIn} className={reviewAction} />}
        />
      ))}
      {loading && <><CommentSkeleton /><CommentSkeleton /></>}
      {more.hasMore && (
        <div className="flex justify-center py-4">
          <button type="button" disabled={loading} onClick={() => void loadMore()} className="min-h-11 rounded-lg border border-bd bg-sf px-5 font-bold shadow-1 focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-50">
            {loading ? 'Đang tải…' : 'Xem thêm đánh giá'}
          </button>
        </div>
      )}
    </div>
  )
}
