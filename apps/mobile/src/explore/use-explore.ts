import { useInfiniteQuery } from '@tanstack/react-query'
import { lenientPage, storySummarySchema } from '@truyenoi/api/schemas'
import { toSearchParams } from '@truyenoi/api/story-query'
import type { Paginated, StoryQuery, StorySummary } from '@truyenoi/api/types'
import { useIsFocused } from 'expo-router'
import { useEffect, useEffectEvent, useId, useMemo, useState } from 'react'
import { AppState } from 'react-native'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
import { useSession } from '@/api/session'
import { useListView, type ListView } from './list-view'
import { useDebounced } from './use-debounced'

const PAGE_SIZE: Record<ListView, number> = { list: 20, grid: 24 }
export const pageSchema = lenientPage(storySummarySchema)
const HOUR = 3600_000
/**
 * Loading the list again asks for page 1 only, and the pages it has stay until that one is here. All of them again would take a
 * call for each. To be spread: React Query passes `pages` on, but names it only in the types of the client's own calls.
 */
const FIRST_PAGE_AGAIN = { pages: 1 }

/** The page with the time it was loaded ("3 giờ trước" is counted from there), and whether 18+ was shown when it was asked for. */
type Page = Paginated<StorySummary> & { loadedAt: number; adult?: boolean }

export type ExploreStatus =
  | 'loading' // nothing to show yet
  | 'failed' // nothing to show: page 1 did not load
  | 'changing' // the stories of the filter before, until the new ones are here
  | 'ready' // there is more to load
  | 'more' // loading the next page
  | 'more-failed'
  | 'end'

/** The stories that match a filter and a search text, page by page. */
export function useExplore(initial: StoryQuery) {
  // Every screen has its own list: reloading one must not shorten the same list on the screen below.
  const id = useId()
  const adult = useSession().me?.showAdult
  const [view, setView] = useListView()
  const [filters, setFilters] = useState(initial)
  const [text, setText] = useState(initial.q ?? '')
  const q = useDebounced(text.trim(), 300) || undefined
  const query = useMemo<StoryQuery>(() => ({ ...filters, q }), [filters, q])

  const pageSize = PAGE_SIZE[view]
  const { data, isPlaceholderData, errorUpdateCount, hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = useInfiniteQuery({
    ...FIRST_PAGE_AGAIN,
    queryKey: [...qk.explore({ ...query, pageSize }), id],
    queryFn: async ({ pageParam, signal }): Promise<Page> => {
      const page = await api(`/api/v1/stories?${toSearchParams({ ...query, page: pageParam, pageSize })}`, pageSchema, { signal })
      return { ...page, loadedAt: Date.now(), adult }
    },
    initialPageParam: 1,
    // Not by the number of stories: those this build cannot read are missing from the page.
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    // The stories of the filter before, but none from before "Hiện truyện 18+" was switched.
    placeholderData: (before) => (before?.pages.every((page) => page.adult === adult) ? before : undefined),
    // A filter chosen again loads anew, as on the web, instead of bringing back all the pages it had.
    gcTime: 0,
  })

  // Also while it is tried again: the stories of the filter before must not come back as the answer.
  const failed = errorUpdateCount > 0 && (!data || isPlaceholderData)
  const pages = failed ? undefined : data?.pages
  // Stories move between pages while the person reads; the second place would be a second row with the same key.
  const items = useMemo(() => {
    const seen = new Set<string>()
    return (pages ?? []).flatMap((page) => page.items).filter(({ id }) => !seen.has(id) && seen.add(id))
  }, [pages])

  const status: ExploreStatus = failed ? 'failed'
    : !data || (isPlaceholderData && !items.length) ? 'loading'
    : isPlaceholderData ? 'changing'
    : isFetchingNextPage ? 'more'
    : isFetchNextPageError ? 'more-failed'
    : hasNextPage ? 'ready' : 'end'

  const loadMore = (): void => { if (hasNextPage && !isFetching) void fetchNextPage() }
  // A page of which this build can read nothing: an empty list never reaches its end, so nobody would ask for the next one.
  const nothingYet = status === 'ready' && !items.length && !isFetching
  useEffect(() => { if (nothingYet) void fetchNextPage() }, [nothingYet, fetchNextPage])

  /** Page 1 again, which then takes the place of all pages. False when it failed. */
  const reload = async (): Promise<boolean> => {
    const { isError, data: kept } = await refetch()
    // The list says once that its end is near, and may have said it meanwhile. Nothing new came, so it will not say it again.
    if (isError && kept?.pages.at(-1)?.hasMore) void fetchNextPage()
    return !isError
  }

  // A tab stays mounted for days. Not sooner than after an hour: whoever comes back from a story would lose their place.
  const focused = useIsFocused()
  const reloadOld = useEffectEvent(() => { if (pages && !isPlaceholderData && Date.now() - pages[0].loadedAt > HOUR) void reload() })
  useEffect(() => {
    if (!focused) return
    reloadOld()
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') reloadOld() })
    return () => app.remove()
  }, [focused])

  return {
    query, items, status, view, setView, text, setText,
    total: pages?.[0].total,
    /** When the list was last loaded from its beginning. */
    loadedAt: pages?.[0].loadedAt,
    now: new Date(pages?.at(-1)?.loadedAt ?? 0),
    /** Changes the filters; the search text has its own state and stays. */
    apply: (update: (q: StoryQuery) => StoryQuery): void => setFilters((cur) => update({ ...cur, q })),
    loadMore,
    retry: (): void => void refetch(),
    reload,
  }
}
