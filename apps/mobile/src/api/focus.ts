import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback } from 'react'

/**
 * Loads a stale query again when its screen comes back to the front: the router keeps a screen mounted below others, so
 * React Query never sees it return. Call it after the `useQuery`; `queryKey` must be the same array on every render.
 */
export function useRefetchOnFocus(queryKey: QueryKey): void {
  const queries = useQueryClient()
  useFocusEffect(useCallback(() => {
    void queries.refetchQueries({ queryKey, exact: true, type: 'active', stale: true }, { cancelRefetch: false })
  }, [queries, queryKey]))
}
