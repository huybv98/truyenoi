import { useInfiniteQuery, type QueryClient } from '@tanstack/react-query'
import { lenientPage, reviewSchema } from '@truyenoi/api/schemas'
import type { Review, StoryDetail } from '@truyenoi/api/types'
import { useMemo } from 'react'
import { api } from '@/api/client'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'

const MINUTE = 60_000
export const pageSchema = lenientPage(reviewSchema)

/** The reviews of a story, newest first, page by page. The story page shows the first ones of the same list. */
export function useReviews(slug: string) {
  const queryKey = useMemo(() => qk.reviews(slug), [slug])
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }) => api(`/api/v1/stories/${encodeURIComponent(slug)}/reviews?page=${pageParam}`, pageSchema, { signal }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    staleTime: MINUTE,
  })
  useRefetchOnFocus(queryKey, MINUTE)

  const pages = query.data?.pages
  // A review written or changed meanwhile moves up and pushes another one onto the next page, which has it a second time.
  const reviews = useMemo(() => {
    const seen = new Set<string>()
    return pages?.flatMap((page) => page.items).filter(({ id }) => !seen.has(id) && seen.add(id))
  }, [pages])
  return { ...query, reviews, total: pages?.[0].total, now: new Date(query.dataUpdatedAt) }
}

/** After writing or deleting one's own review: shows it at once, then loads the story's score and list again. */
export function showOwnReview(queries: QueryClient, slug: string, review: Review | null): void {
  // With its old time: the rest of it, such as where they stopped reading, is no newer than it was (useFreshViewer).
  const updatedAt = queries.getQueryState(qk.story(slug))?.dataUpdatedAt
  queries.setQueryData<StoryDetail | null>(qk.story(slug), (story) => (story?.viewer ? { ...story, viewer: { ...story.viewer, review } } : story), { updatedAt })
  for (const queryKey of [qk.story(slug), qk.reviews(slug)]) void queries.invalidateQueries({ queryKey, exact: true })
}
