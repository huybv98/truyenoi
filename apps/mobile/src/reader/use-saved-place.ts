import { useQueryClient } from '@tanstack/react-query'
import type { StoryDetail } from '@truyenoi/api/types'
import { useEffect, useState } from 'react'
import { qk } from '@/api/queries'

/** `known` is false when the server did not say in time: then there may be a place, and the top of the chapter must not replace it. */
export interface SavedPlace { offset: number | null; page: number | null; known: boolean }

const TOP: SavedPlace = { offset: null, page: null, known: true }
/** The chapter opens after this at the latest. */
const PATIENCE_MS = 3000

/**
 * Where the person stopped in chapter `n`, when `wanted` ("Đọc tiếp"); null until that is clear. The story that StoryGate
 * loaded says it, but not if that is older than `openedAt`: they may have read on elsewhere since. Use it below StoryGate.
 */
export function useSavedPlace(slug: string, n: number, wanted: boolean, openedAt: number): SavedPlace | null {
  const queries = useQueryClient()
  const [place, setPlace] = useState<SavedPlace | null>(null)
  useEffect(() => {
    if (!wanted) return
    const queryKey = qk.story(slug)
    let over = false
    const end = () => {
      if (over) return
      over = true
      const known = (queries.getQueryState(queryKey)?.dataUpdatedAt ?? 0) >= openedAt
      const viewer = known ? queries.getQueryData<StoryDetail | null>(queryKey)?.viewer : null
      setPlace(viewer?.readChapter === n ? { offset: viewer.readOffset ?? null, page: viewer.readPage ?? null, known } : { ...TOP, known })
    }
    const timer = setTimeout(end, PATIENCE_MS)
    void queries.refetchQueries({ queryKey, exact: true, predicate: ({ state }) => state.dataUpdatedAt < openedAt }, { cancelRefetch: false }).then(end)
    return () => { over = true; clearTimeout(timer) }
  }, [queries, slug, n, wanted, openedAt])
  return wanted ? place : TOP
}
