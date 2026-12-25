import { keepPreviousData, useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { lenientPage, storySummarySchema } from '@truyenoi/api/schemas'
import { toSearchParams } from '@truyenoi/api/story-query'
import type { Paginated, StoryQuery, StorySummary } from '@truyenoi/api/types'
import { useIsFocused } from 'expo-router'
import { useEffect, useEffectEvent, useId, useMemo, useState } from 'react'
import { AppState } from 'react-native'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
import { useListView, type ListView } from './list-view'
import { useDebounced } from './use-debounced'

const PAGE_SIZE: Record<ListView, number> = { list: 20, grid: 24 }
export const pageSchema = lenientPage(storySummarySchema)
const HOUR = 3600_000

/** The page with the time it was loaded: "3 giờ trước" is counted from there. */
type Page = Paginated<StorySummary> & { loadedAt: number }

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
  const queries = useQueryClient()
  const [view, setView] = useListView()
  const [filters, setFilters] = useState(initial)
  const [text, setText] = useState(initial.q ?? '')
  const q = useDebounced(text.trim(), 300) || undefined
  const query = useMemo<StoryQuery>(() => ({ ...filters, q }), [filters, q])

  const pageSize = PAGE_SIZE[view]
  const queryKey = [...qk.explore({ ...query, pageSize }), id]
  const { data, isPlaceholderData, errorUpdateCount, hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam, signal }): Promise<Page> => {
      const page = await api(`/api/v1/stories?${toSearchParams({ ...query, page: pageParam, pageSize })}`, pageSchema, { signal })
      return { ...page, loadedAt: Date.now() }
    },
    initialPageParam: 1,
    // Not by the number of stories: those this build cannot read are missing from the page.
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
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

  /** Page 1 again, without the others: asking for all of them would take a call for each. False when it failed. */
  const reload = async (): Promise<boolean> => {
    queries.setQueryData<InfiniteData<Page, number>>(queryKey, (old) => old && { pages: old.pages.slice(0, 1), pageParams: old.pageParams.slice(0, 1) })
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
    now: new Date(pages?.at(-1)?.loadedAt ?? 0),
    /** Changes the filters; the search text has its own state and stays. */
    apply: (update: (q: StoryQuery) => StoryQuery): void => setFilters((cur) => update({ ...cur, q })),
    loadMore,
    retry: (): void => void refetch(),
    reload,
  }
}
