import { useQueryClient } from '@tanstack/react-query'
import type { StoryDetail } from '@truyenoi/api/types'
import { useEffect, useState } from 'react'
import { qk } from '@/api/queries'

/** `known` is false when the server did not say, or not in time: then `viewer` is what an earlier answer said. */
export interface FreshViewer { viewer: StoryDetail['viewer'] | null; known: boolean }

/** What needs the answer waits this long at the most. */
const PATIENCE_MS = 3000

/**
 * What this person did in a story; null until that is clear, and unless `wanted`. The story that StoryGate loaded says it,
 * but not if that is older than `openedAt`: they may have gone on elsewhere since. `patient` waits for the server however
 * long it takes; a later `openedAt` asks again. Use it below StoryGate.
 */
export function useFreshViewer(slug: string, wanted: boolean, openedAt: number, patient = false): FreshViewer | null {
  const queries = useQueryClient()
  const [fresh, setFresh] = useState<FreshViewer | null>(null)
  useEffect(() => {
    if (!wanted) return
    const queryKey = qk.story(slug)
    let over = false
    const end = () => {
      if (over) return
      over = true
      setFresh({ viewer: queries.getQueryData<StoryDetail | null>(queryKey)?.viewer ?? null, known: (queries.getQueryState(queryKey)?.dataUpdatedAt ?? 0) >= openedAt })
    }
    const timer = patient ? undefined : setTimeout(end, PATIENCE_MS)
    void queries.refetchQueries({ queryKey, exact: true, predicate: ({ state }) => state.dataUpdatedAt < openedAt }, { cancelRefetch: false }).then(end)
    return () => { over = true; clearTimeout(timer); setFresh(null) }
  }, [queries, slug, wanted, openedAt, patient])
  return wanted ? fresh : null
}
