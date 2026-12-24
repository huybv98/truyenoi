import { useQuery } from '@tanstack/react-query'
import { homeFeedSchema } from '@truyenoi/api/schemas'
import { useNavigation } from 'expo-router'
import { useEffect } from 'react'
import { api } from '@/api/client'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'
import { TOAST_FAILED, useToast } from '@/ui/Toast'

/** The home screen's data: loaded again on return after a minute. A failed reload keeps the old data and says so. */
export function useHomeFeed() {
  const feed = useQuery({ queryKey: qk.home, queryFn: ({ signal }) => api('/api/v1/home', homeFeedSchema, { signal }), staleTime: 60_000 })
  useRefetchOnFocus(qk.home)

  const toast = useToast()
  const navigation = useNavigation()
  const { isRefetchError, error } = feed
  useEffect(() => {
    // Another screen can ask for the reload; nobody waits for it there.
    if (isRefetchError && error && navigation.isFocused()) toast(TOAST_FAILED, 'error')
  }, [isRefetchError, error, navigation, toast])

  return feed
}
