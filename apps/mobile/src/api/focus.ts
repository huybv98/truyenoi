import { useQueryClient, type Query, type QueryKey } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback } from 'react'
import { AppState } from 'react-native'

/**
 * Loads a query that is older than `staleTime` again when its screen comes back to the front, and when the app does while
 * that screen is open. The router keeps a screen mounted below others, and the query client does not watch the app, since a
 * chapter must never load again by itself. Call it after the `useQuery`; `queryKey` must be the same array on every render.
 */
export function useRefetchOnFocus(queryKey: QueryKey, staleTime: number): void {
  const queries = useQueryClient()
  useFocusEffect(useCallback(() => {
    // By the clock, not by the filter `stale`: that one waits for a timer, and timers stand still in the background.
    const old = (query: Query) => query.isStaleByTime(staleTime)
    const load = () => void queries.refetchQueries({ queryKey, exact: true, type: 'active', predicate: old }, { cancelRefetch: false })
    load()
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') load() })
    return () => app.remove()
  }, [queries, queryKey, staleTime]))
}
