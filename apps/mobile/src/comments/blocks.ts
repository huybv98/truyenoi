import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import type { CommentPage, Paginated, Review } from '@truyenoi/api/types'
import { qk } from '@/api/queries'

/**
 * After a person was blocked or unblocked: everything that hides blocked people loads again, at once where it is open.
 * `blocked`, the one who was just blocked, leaves the lists before that, so also when they cannot be loaded.
 */
export function blocksChanged(queries: QueryClient, blocked?: string): void {
  const keys = [qk.allComments, qk.allReviews, qk.home, qk.blocks]
  // First: an answer on its way may be older than the block, and stopping it puts back what was there when it was asked for.
  for (const queryKey of keys) void queries.cancelQueries({ queryKey })
  if (blocked !== undefined) {
    queries.setQueryData<string[]>(qk.justBlocked, (all = []) => [...all, blocked])
    const others = <T extends { user: { id: string } }>(items: T[]) => items.filter((item) => item.user.id !== blocked)
    queries.setQueriesData<InfiniteData<CommentPage>>({ queryKey: qk.allComments }, (data) => data && {
      ...data, pages: data.pages.map((page) => ({ ...page, items: others(page.items).map((root) => ({ ...root, replies: others(root.replies) })) })),
    })
    queries.setQueriesData<InfiniteData<Paginated<Review>>>({ queryKey: qk.allReviews }, (data) => data && {
      ...data, pages: data.pages.map((page) => ({ ...page, items: others(page.items) })),
    })
  }
  for (const queryKey of keys) void queries.invalidateQueries({ queryKey })
}
