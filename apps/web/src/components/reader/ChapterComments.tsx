'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { CommentComposer } from '@/components/comments/CommentComposer'
import { UserAvatar } from '@/components/common/UserAvatar'
import { apiFetch } from '@truyenoi/api/client'
import { commentErrorText } from '@truyenoi/api/comment'
import { commentSchema, paginated } from '@truyenoi/api/schemas'
import type { Comment } from '@truyenoi/api/types'
import { timeAgo } from '@truyenoi/api/format'

const SHOWN = 3
const pageSchema = paginated(commentSchema)

// End of a chapter (web): its latest comments, a box to write one, and the way to the full list.
// Likes, replies and reports stay on the comments page.
export function ChapterComments({ slug, n, count, loggedIn }: { slug: string; n: number; count: number; loggedIn: boolean }) {
  const router = useRouter()
  const [items, setItems] = useState<Comment[] | null>(null)
  const [total, setTotal] = useState(count)
  const [error, setError] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [now] = useState(() => new Date())

  useEffect(() => {
    const ac = new AbortController()
    apiFetch(`/api/v1/stories/${slug}/comments?chapter=${n}&sort=new`, pageSchema, { signal: ac.signal })
      .then((p) => setItems(p.items.slice(0, SHOWN)), () => { if (!ac.signal.aborted) setFailed(true) })
    return () => ac.abort()
  }, [slug, n, attempt])

  const retry = () => { setFailed(false); setAttempt((a) => a + 1) }

  const href = `/truyen/${slug}/binh-luan?chapter=${n}`
  const submit = async (body: string): Promise<boolean> => {
    if (!loggedIn) { router.push(`/dang-nhap?next=${encodeURIComponent(`/truyen/${slug}/chuong/${n}`)}`); return false }
    setError(null)
    try {
      const c = await apiFetch(`/api/v1/stories/${slug}/comments`, commentSchema, { method: 'POST', body: JSON.stringify({ body, chapterN: n }) })
      setItems((l) => [c, ...(l ?? [])].slice(0, SHOWN))
      setTotal((t) => t + 1)
      return true
    } catch (e) {
      setError(commentErrorText(e))
      return false
    }
  }

  return (
    <section aria-label={`Bình luận mới của chương ${n}`} className="mt-4">
      {items?.map((c) => (
        <div key={c.id} data-testid="chapter-comment" className="flex gap-2.5 py-2.5">
          <UserAvatar name={c.user.name} url={c.user.avatarUrl} className="size-[30px] text-xs" />
          <div className="min-w-0 flex-1">
            <b>{c.user.name}</b> <span className="opacity-70">· {timeAgo(c.createdAt, now)}</span>
            <div className="mt-0.5 leading-normal break-words whitespace-pre-wrap">{c.body}</div>
          </div>
        </div>
      ))}
      {failed && (
        <p role="alert" className="py-2">Không tải được bình luận. <button type="button" onClick={retry} className="min-h-11 px-2 underline focus-visible:outline-2 focus-visible:outline-ac">Thử lại</button></p>
      )}
      {items && items.length === 0 && <p className="py-2 opacity-70">Chưa có bình luận nào cho chương này.</p>}
      <CommentComposer inline replyTo={null} onCancelReply={() => {}} onSubmit={submit} error={error} />
      {total > SHOWN && (
        <Link href={href} className="inline-flex min-h-11 items-center underline focus-visible:outline-2 focus-visible:outline-ac">Xem tất cả {total} bình luận</Link>
      )}
    </section>
  )
}
