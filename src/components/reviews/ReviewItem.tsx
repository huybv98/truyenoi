'use client'

import { Star } from '@phosphor-icons/react/dist/ssr'
import type { ReactNode } from 'react'
import { useRef } from 'react'
import { z } from 'zod'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { apiFetch, ApiClientError } from '@/lib/api/client'
import type { Review } from '@/lib/api/types'
import { initials, timeAgo } from '@/lib/format'

const REPORT_REASON = 'Nội dung không phù hợp'

// Same small text buttons as under a comment: 44px tall on touch screens.
export const reviewAction = 'inline-flex min-h-11 items-center gap-1 rounded px-1 focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11'

export function Stars({ value, size = 13 }: { value: number; size?: number }) {
  return (
    <span role="img" aria-label={`${value} sao`} className="inline-flex text-ac">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} weight={n <= value ? 'fill' : 'regular'} aria-hidden />)}
    </span>
  )
}

// One report per review at a time; guests and expired sessions go to login.
export function useReviewReport(loggedIn: boolean, login: () => void) {
  const toast = useToast()
  const busy = useRef(new Set<string>())
  return async (r: Review) => {
    if (!loggedIn) return login()
    if (busy.current.has(r.id)) return
    busy.current.add(r.id)
    try {
      await apiFetch(`/api/v1/reviews/${r.id}/report`, z.undefined(), { method: 'POST', body: JSON.stringify({ reason: REPORT_REASON }) })
      toast('Đã gửi báo cáo')
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 401) login(); else toast(TOAST_FAILED, 'error')
    } finally { busy.current.delete(r.id) }
  }
}

export function ReviewItem({ review, now, onReport, actions }: { review: Review; now: string; onReport?: () => void; actions?: ReactNode }) {
  return (
    <div data-testid="review" className="flex gap-2.5 py-3.5">
      <div aria-hidden className="flex size-[34px] flex-none items-center justify-center rounded-full bg-sf2 text-xs font-bold text-mu">{initials(review.user.name)}</div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-1.5">
          <b>{review.user.name}</b> <Stars value={review.stars} /> <span className="text-body text-mu">· {timeAgo(review.updatedAt, new Date(now))} trước</span>
        </div>
        {review.body && <div className="mt-0.5 leading-normal break-words whitespace-pre-wrap">{review.body}</div>}
        {(actions || onReport) && (
          <div className="mt-1 flex gap-3 text-xs text-mu">
            {actions}
            {onReport && <button type="button" onClick={onReport} className={reviewAction}>Báo cáo</button>}
          </div>
        )}
      </div>
    </div>
  )
}
