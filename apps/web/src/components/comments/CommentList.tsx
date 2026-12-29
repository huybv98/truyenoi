'use client'

import { Heart } from '@phosphor-icons/react/dist/ssr'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { ReportUser } from '@/components/common/ReportButton'
import { Segmented } from '@/components/common/Segmented'
import { CommentSkeleton } from '@/components/common/Skeleton'
import { TOAST_FAILED, useToast } from '@/components/common/Toast'
import { apiFetch, ApiClientError } from '@truyenoi/api/client'
import { commentErrorText, REPORT_REASON } from '@truyenoi/api/comment'
import { commentSchema, likeResultSchema, paginated } from '@truyenoi/api/schemas'
import type { Comment, Paginated } from '@truyenoi/api/types'
import { timeAgo } from '@truyenoi/api/format'
import { UserAvatar } from '@/components/common/UserAvatar'
import { cn } from '@/lib/utils'
import { CommentComposer } from './CommentComposer'

type Sort = 'new' | 'top'
const pageSchema = paginated(commentSchema)

// Applies fn to the comment with this id, whether it is a root or a reply.
const patch = (list: Comment[], id: string, fn: (c: Comment) => Comment): Comment[] =>
  list.map((c) => (c.id === id ? fn(c) : { ...c, replies: c.replies.map((r) => (r.id === id ? fn(r) : r)) }))

const act = 'inline-flex min-h-11 items-center gap-1 rounded px-1 focus-visible:outline-2 focus-visible:outline-ac md:min-h-8 md:pointer-coarse:min-h-11'

export function CommentList({ slug, title, initial, total, sort, viewerId, now, chapter }: {
  slug: string; title: string; initial: Paginated<Comment>; total: number; sort: Sort; viewerId: string | null; now: string; chapter?: number
}) {
  const loggedIn = viewerId !== null
  const router = useRouter()
  const toast = useToast()
  const pathname = usePathname()
  const when = new Date(now)
  // Query string that keeps the chapter filter across sort changes and login redirects.
  const qs = (sortPart: string) => [sortPart, chapter ? `chapter=${chapter}` : ''].filter(Boolean).join('&')
  const withQs = (q: string) => (q ? `${pathname}?${q}` : pathname)

  // Server props are the source of truth; a new page 1 (sort change) resets local state.
  const [src, setSrc] = useState(initial)
  const [items, setItems] = useState(initial.items)
  const [more, setMore] = useState({ page: initial.page, hasMore: initial.hasMore })
  const [count, setCount] = useState(total)
  const [loadingMore, setLoadingMore] = useState(false)
  if (src !== initial) {
    setSrc(initial); setItems(initial.items); setMore({ page: initial.page, hasMore: initial.hasMore }); setCount(total); setLoadingMore(false)
  }
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const liking = useRef(new Set<string>())
  const reporting = useRef(new Set<string>())
  // A load belongs to the page 1 it continues; a new page 1 (sort change) or unmount aborts it.
  const loadCtrl = useRef<AbortController | null>(null)
  useEffect(() => () => loadCtrl.current?.abort(), [initial])

  const login = () => router.push(`/dang-nhap?next=${encodeURIComponent(withQs(qs(sort === 'top' ? 'sort=top' : '')))}`)
  // 401 means the session is gone; anything else is shown as a short message.
  const fail = (e: unknown, msg: string, show: (m: string) => void) => {
    if (e instanceof ApiClientError && e.status === 401) login(); else { show(msg); toast(TOAST_FAILED, 'error') }
  }

  const like = async (c: Comment) => {
    if (!loggedIn) return login()
    if (liking.current.has(c.id)) return
    liking.current.add(c.id)
    const on = !c.likedByViewer
    const set = (liked: boolean, likes: number) => setItems((l) => patch(l, c.id, (x) => ({ ...x, likedByViewer: liked, likes })))
    set(on, c.likes + (on ? 1 : -1))
    setNotice(null)
    try {
      const r = await apiFetch(`/api/v1/comments/${c.id}/like`, likeResultSchema, { method: on ? 'PUT' : 'DELETE' })
      set(r.likedByViewer, r.likes)
    } catch (e) {
      set(c.likedByViewer, c.likes)
      fail(e, 'Không thích được bình luận, vui lòng thử lại.', setNotice)
    } finally { liking.current.delete(c.id) }
  }

  const report = async (c: Comment) => {
    if (!loggedIn) return login()
    if (reporting.current.has(c.id)) return
    reporting.current.add(c.id)
    setNotice(null)
    try {
      await apiFetch(`/api/v1/comments/${c.id}/report`, z.undefined(), { method: 'POST', body: JSON.stringify({ reason: REPORT_REASON }) })
      setNotice('Đã gửi báo cáo, cảm ơn bạn.')
      toast('Đã gửi báo cáo')
    } catch (e) { fail(e, 'Không gửi được báo cáo, vui lòng thử lại.', setNotice) } finally { reporting.current.delete(c.id) }
  }

  const reply = (c: Comment) => {
    if (!loggedIn) return login()
    setReplyTo({ id: c.id, name: c.user.name })
  }

  const submit = async (body: string): Promise<boolean> => {
    if (!loggedIn) { login(); return false }
    setError(null)
    try {
      const c = await apiFetch(`/api/v1/stories/${slug}/comments`, commentSchema, {
        method: 'POST', body: JSON.stringify(replyTo ? { body, parentId: replyTo.id } : { body, ...(chapter ? { chapterN: chapter } : {}) }),
      })
      // The server attaches a reply to its root, so find the root that holds the target.
      setItems((l) => replyTo
        ? l.map((r) => (r.id === replyTo.id || r.replies.some((x) => x.id === replyTo.id) ? { ...r, replies: [...r.replies, c] } : r))
        : [c, ...l])
      setCount((n) => n + 1)
      setReplyTo(null)
      toast('Đã đăng bình luận')
      return true
    } catch (e) {
      fail(e, commentErrorText(e), setError)
      return false
    }
  }

  const loadMore = async () => {
    loadCtrl.current?.abort()
    const ac = new AbortController()
    loadCtrl.current = ac
    setLoadingMore(true)
    setNotice(null)
    try {
      const p = await apiFetch(`/api/v1/stories/${slug}/comments?sort=${sort}&page=${more.page + 1}${chapter ? `&chapter=${chapter}` : ''}`, pageSchema, { signal: ac.signal })
      if (ac.signal.aborted) return
      setItems((l) => [...l, ...p.items.filter((x) => !l.some((y) => y.id === x.id))])
      setMore({ page: p.page, hasMore: p.hasMore })
    } catch (e) {
      if (!ac.signal.aborted) fail(e, 'Không tải được thêm bình luận.', setNotice)
    } finally {
      if (!ac.signal.aborted) setLoadingMore(false)
    }
  }

  const one = (c: Comment, isReply: boolean) => (
    <div key={c.id} data-testid="comment" className={cn('flex gap-2.5 py-3.5', isReply && 'pl-11')}>
      <UserAvatar name={c.user.name} url={c.user.avatarUrl} className="size-[34px] text-xs" />
      <div className="min-w-0 flex-1">
        <div>
          <b>{c.user.name}</b> <span className="text-body text-mu">· {timeAgo(c.createdAt, when)}</span>
          {c.chapterN !== null && <span className="ml-1.5 inline-block rounded-sm bg-acs px-1.5 py-px align-middle text-2xs font-semibold whitespace-nowrap text-ac">Chương {c.chapterN}</span>}
        </div>
        <div className="mt-0.5 leading-normal break-words whitespace-pre-wrap">{c.body}</div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-mu">
          <button type="button" aria-pressed={c.likedByViewer} aria-label={`Thích (${c.likes})`} onClick={() => void like(c)} className={cn(act, c.likedByViewer && 'text-ac')}>
            <Heart size={13} weight={c.likedByViewer ? 'fill' : 'regular'} aria-hidden /> {c.likes}
          </button>
          <button type="button" onClick={() => reply(c)} className={act}>Trả lời</button>
          <button type="button" onClick={() => void report(c)} className={act}>Báo cáo</button>
          {c.user.id !== viewerId && <ReportUser user={c.user} signedIn={loggedIn} login={login} className={act} />}
        </div>
      </div>
    </div>
  )

  return (
    <div className="container-page flex min-h-[calc(100dvh-3.5rem)] flex-col">
      <div className="pt-4">
        <h1 className="text-xl font-extrabold tracking-tight">Bình luận ({count})</h1>
        <div className="text-body text-mu">{title}{chapter ? ` · Chương ${chapter}` : ''}</div>
        <div className="mt-3 max-w-80">
          <Segmented<Sort>
            label="Sắp xếp bình luận" value={sort}
            options={[{ value: 'new', label: 'Mới nhất' }, { value: 'top', label: 'Nổi bật' }]}
            onChange={(v) => router.replace(withQs(qs(v === 'top' ? 'sort=top' : '')), { scroll: false })}
          />
        </div>
      </div>
      {notice && <p role="status" className="pt-3 text-body text-ac">{notice}</p>}
      <div className="flex-1">
        {items.length === 0 && <p className="py-6 text-mu">Chưa có bình luận nào. Hãy là người đầu tiên.</p>}
        {items.map((c) => (
          <div key={c.id}>{one(c, false)}{c.replies.map((r) => one(r, true))}</div>
        ))}
        {loadingMore && <><CommentSkeleton /><CommentSkeleton /></>}
        {more.hasMore && (
          <div className="flex justify-center py-4">
            <button type="button" disabled={loadingMore} onClick={() => void loadMore()} className="min-h-11 rounded-lg border border-bd bg-sf px-5 font-bold shadow-1 focus-visible:outline-2 focus-visible:outline-ac disabled:opacity-50">
              {loadingMore ? 'Đang tải…' : 'Xem thêm bình luận'}
            </button>
          </div>
        )}
      </div>
      <CommentComposer replyTo={replyTo} onCancelReply={() => setReplyTo(null)} onSubmit={submit} error={error} />
    </div>
  )
}
