import { keepPreviousData, skipToken, useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { commentErrorText } from '@truyenoi/api/comment'
import { commentPageSchema, commentSchema, likeResultSchema } from '@truyenoi/api/schemas'
import type { Comment, CommentPage } from '@truyenoi/api/types'
import { useEffect, useMemo, useRef } from 'react'
import { api } from '@/api/client'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'
import { TOAST_FAILED, useToast } from '@/ui/Toast'

const MINUTE = 60_000

export type CommentSort = 'new' | 'top'
/** `writers`: who wrote the comment and the root of its thread. `blockedBefore`: how many people were blocked when it was chosen. */
export type ReplyTo = { id: string; rootId: string; name: string; writers: string[]; blockedBefore: number }

/** `at` is when the page was asked for: what this person did later is newer than the page. Ages are counted from it too. */
type Page = CommentPage & { at: number }
/** A comment with its replies; `at` as in its page. */
export type Thread = { comment: Comment; at: number }

/**
 * What this person wrote and liked, laid over the pages when they are shown. Written into the pages it would be lost: the answer
 * of a load that began before replaces them, "Xem thêm" included, and a list sorted by likes has a new comment on a later page.
 */
type Own = {
  written: { comment: Comment; rootId: string | null; at: number }[]
  likes: Record<string, { likes: number; likedByViewer: boolean; at: number }>
}
const NOTHING: Own = { written: [], likes: {} }
const changeOwn = (queries: QueryClient, slug: string, change: (own: Own) => Own) =>
  queries.setQueryData<Own>(qk.ownComments(slug), (own = NOTHING) => change(own))

const pathOf = (slug: string) => `/api/v1/stories/${encodeURIComponent(slug)}/comments`

/** The comments of a story, or of its chapter `n`, page by page. */
export function useComments(slug: string, n: number | null, sort: CommentSort) {
  const queryKey = useMemo(() => qk.comments(slug, n, sort), [slug, n, sort])
  const { data, isPlaceholderData, errorUpdateCount, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam, signal }): Promise<Page> => {
      const at = Date.now()
      return { ...await api(`${pathOf(slug)}?sort=${sort}&page=${pageParam}${n === null ? '' : `&chapter=${n}`}`, commentPageSchema, { signal }), at }
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    staleTime: MINUTE,
    // Only for the number in the heading while another order loads.
    placeholderData: keepPreviousData,
  })
  useRefetchOnFocus(queryKey, MINUTE)
  const own = useQuery<Own>({ queryKey: qk.ownComments(slug), queryFn: skipToken }).data ?? NOTHING

  const pages = isPlaceholderData ? undefined : data?.pages
  const written = useMemo(() => own.written.filter((w) => n === null || w.comment.chapterN === n), [own, n])
  const threads = useMemo(() => merge(pages ?? [], { ...own, written }), [pages, own, written])
  return {
    threads,
    count: data && countOf(data.pages, written),
    loaded: !!pages,
    failed: !pages && errorUpdateCount > 0,
    hasMore: !!pages && hasNextPage,
    loadingMore: isFetchingNextPage,
    moreFailed: isFetchNextPageError,
    loadMore: (): void => void fetchNextPage(),
    retry: (): void => void refetch(),
  }
}

/** The server's number, replies included, and what this person has written since. */
function countOf(pages: Page[], written: Own['written']): number {
  const last = pages[pages.length - 1]
  const loaded = new Set(pages.flatMap((page) => page.items.flatMap((root) => [root.id, ...root.replies.map((reply) => reply.id)])))
  // A server older than this app gives only the number of roots.
  return (last.commentCount ?? last.total) + written.filter((w) => w.at >= last.at && !loaded.has(w.comment.id)).length
}

function merge(pages: Page[], { written, likes }: Own): Thread[] {
  const newest = pages[0]?.at ?? 0
  // A comment written meanwhile pushes another one onto the next page, which has it a second time.
  const seen = new Set<string>()
  const loaded = pages.flatMap(({ items, at }) => items.map((comment) => ({ comment, at, since: at }))).filter(({ comment: { id } }) => !seen.has(id) && seen.add(id))
  // Not in a page, so no page can know its likes better; but it ages with the list around it.
  const mine = written.filter((w) => w.rootId === null && !seen.has(w.comment.id)).reverse().map(({ comment, at }) => ({ comment, at: Math.max(at, newest), since: at }))
  return [...mine, ...loaded].map(({ comment: root, at, since }) => {
    const liked = (comment: Comment): Comment => {
      const like = likes[comment.id]
      return like && like.at >= since ? { ...comment, likes: like.likes, likedByViewer: like.likedByViewer } : comment
    }
    const under = written.filter((w) => w.rootId === root.id && !root.replies.some((r) => r.id === w.comment.id)).map((w) => w.comment)
    return { at, comment: { ...liked(root), replies: [...root.replies, ...under].map(liked) } }
  })
}

/** The comment is in the lists only when the server has taken it, which may refuse it (a mute, the spam rules). */
export function useSendComment(slug: string, n: number | null) {
  const queries = useQueryClient()
  const toast = useToast()
  const left = useRef(false)
  useEffect(() => {
    left.current = false
    return () => { left.current = true }
  }, [])
  return useMutation({
    mutationFn: ({ body, replyTo }: { body: string; replyTo: ReplyTo | null }) => api(pathOf(slug), commentSchema, {
      method: 'POST', body: JSON.stringify(replyTo ? { body, parentId: replyTo.id } : { body, ...(n !== null && { chapterN: n }) }),
    }),
    onSuccess: (comment, { replyTo }) => {
      changeOwn(queries, slug, (own) => ({ ...own, written: [...own.written, { comment, rootId: replyTo?.rootId ?? null, at: Date.now() }] }))
      // The number on the story page and "Bình luận mới" at home: they load again when they are shown.
      for (const queryKey of [qk.story(slug), qk.home]) void queries.invalidateQueries({ queryKey, exact: true, refetchType: 'none' })
    },
    // The composer shows it beside the box, unless the person has left it. Not called for a session that is over (src/api/auth.ts).
    onError: (error) => { if (left.current) toast(commentErrorText(error), 'error') },
  })
}

/** The heart changes with the tap and goes back when the request fails. Taps before the answer do nothing, as on the web. */
export function useLike(slug: string, { id, likes, likedByViewer }: Comment): { liked: boolean; likes: number; toggle(): void } {
  const queries = useQueryClient()
  const toast = useToast()
  const { mutate, isPending, variables } = useMutation({
    mutationFn: (like: boolean) => api(`/api/v1/comments/${encodeURIComponent(id)}/like`, likeResultSchema, { method: like ? 'PUT' : 'DELETE' }),
    onSuccess: (result) => { changeOwn(queries, slug, (own) => ({ ...own, likes: { ...own.likes, [id]: { ...result, at: Date.now() } } })) },
    onError: () => toast(TOAST_FAILED, 'error'),
  })
  const liked = isPending ? variables : likedByViewer
  return {
    liked,
    likes: likes + (liked === likedByViewer ? 0 : liked ? 1 : -1),
    toggle: () => { if (!isPending) mutate(!liked) },
  }
}
