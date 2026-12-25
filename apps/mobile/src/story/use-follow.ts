import { useMutation, useQueryClient } from '@tanstack/react-query'
import { followResultSchema } from '@truyenoi/api/schemas'
import type { StoryDetail } from '@truyenoi/api/types'
import { useRef } from 'react'
import { api, sessionOver } from '@/api/client'
import { qk } from '@/api/queries'
import { TOAST_FAILED, useToast } from '@/ui/Toast'

/** `initial` is what the server last said. `following` changes with the tap and goes back to it when the request fails. */
export function useFollow(slug: string, initial: boolean): { following: boolean; toggle(): void } {
  const queries = useQueryClient()
  const toast = useToast()
  const { mutate, isPending, variables } = useMutation({
    // One after the other: two at once could reach the server in the wrong order.
    scope: { id: `follow-${slug}` },
    mutationFn: (follow: boolean) => api(`/api/v1/me/follows/${encodeURIComponent(slug)}`, followResultSchema, { method: follow ? 'PUT' : 'DELETE' }),
    onSuccess: ({ following }) => {
      // With its old time: the rest of it, such as where they stopped reading, is no newer than it was (useFreshViewer).
      const updatedAt = queries.getQueryState(qk.story(slug))?.dataUpdatedAt
      queries.setQueryData<StoryDetail | null>(qk.story(slug), (story) => (story?.viewer ? { ...story, viewer: { ...story.viewer, following } } : story), { updatedAt })
      void queries.invalidateQueries({ queryKey: qk.story(slug), exact: true })
      // They lie below this screen and load again when they are shown (useRefetchOnFocus).
      for (const queryKey of [qk.home, qk.library]) void queries.invalidateQueries({ queryKey, refetchType: 'none' })
    },
  })
  // The last tap that has no answer yet: a second one can come before the first is on the screen.
  const asked = useRef<boolean | null>(null)

  const toggle = () => {
    const follow = !(asked.current ?? initial)
    asked.current = follow
    // These run for the last tap only, and only while the screen is there.
    mutate(follow, {
      // Two taps that take each other back leave nothing to report.
      onSuccess: () => { if (follow !== initial) toast(follow ? 'Đã theo dõi truyện' : 'Đã bỏ theo dõi truyện') },
      onError: (error) => { if (!sessionOver(error)) toast(TOAST_FAILED, 'error') },
      onSettled: () => { asked.current = null },
    })
  }
  return { following: isPending ? variables : initial, toggle }
}
