import { useQuery } from '@tanstack/react-query'
import { ApiClientError } from '@truyenoi/api/client'
import { storyDetailSchema } from '@truyenoi/api/schemas'
import type { StoryDetail } from '@truyenoi/api/types'
import { Fragment, useMemo, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'
import { useSession } from '@/api/session'
import { GUTTER, RADIUS } from '@/theme/tokens'
import { ErrorState } from '@/ui/ErrorState'
import { Skeleton } from '@/ui/Skeleton'
import { AdultGate } from './AdultGate'
import { StoryCardSkeleton } from './StoryCard'
import { StoryNotFound } from './StoryNotFound'

const MINUTE = 60_000

/**
 * Around every screen below /truyen/[slug]: `children` are called only with a story that exists and that this person may see.
 * What belongs to the story, above all its chapters, is asked for by what they return, never beside this: the server counts
 * each load of a chapter as a read, and does not refuse one of an 18+ story. `now` is when the story was loaded.
 * `header` stands above what this shows itself, for a screen whose `children` bring their own.
 */
export function StoryGate({ slug, header, children }: { slug: string; header?: ReactNode; children: (story: StoryDetail, now: Date) => ReactNode }) {
  const { me } = useSession()
  const queryKey = useMemo(() => qk.story(slug), [slug])
  const { data: story, dataUpdatedAt, errorUpdateCount, refetch } = useQuery({
    queryKey,
    // null: there is no such story. That is an answer, not a failure to be tried again.
    queryFn: ({ signal }): Promise<StoryDetail | null> => api(`/api/v1/stories/${encodeURIComponent(slug)}`, storyDetailSchema, { signal }).catch((error: unknown) => {
      if (error instanceof ApiClientError && error.status === 404) return null
      throw error
    }),
    staleTime: MINUTE,
  })
  useRefetchOnFocus(queryKey, MINUTE)

  if (story === null) return <>{header}<StoryNotFound slug={slug} /></>
  // Stays during a retry, which it reports itself.
  if (!story) return <>{header}{errorUpdateCount > 0 ? <View style={styles.failed}><ErrorState onRetry={() => void refetch()} /></View> : <Loading />}</>
  if (story.adult && !me?.showAdult) return <>{header}<AdultGate /></>
  // A link from outside can bring another story to the open screen: nothing typed or opened for this one may stay.
  return <Fragment key={slug}>{children(story, new Date(dataUpdatedAt))}</Fragment>
}

/** The web's: a cover with its title, the tabs, a block, a row of cards. */
function Loading() {
  return (
    <View accessible accessibilityLabel="Đang tải" style={styles.loading}>
      <View style={styles.head}>
        <Skeleton style={styles.cover} />
        <View style={styles.lines}>
          <Skeleton style={{ height: 24, width: '75%' }} />
          <Skeleton style={{ height: 16, width: '50%' }} />
          <Skeleton style={{ height: 16, width: '66%' }} />
        </View>
      </View>
      <Skeleton style={{ height: 44, borderRadius: RADIUS.lg }} />
      <Skeleton style={{ height: 96, borderRadius: RADIUS['2xl'] }} />
      <View style={styles.cards}>{[1, 2, 3].map((card) => <View key={card} style={styles.card}><StoryCardSkeleton /></View>)}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  failed: { flex: 1, justifyContent: 'center', padding: GUTTER },
  loading: { flex: 1, gap: 16, paddingHorizontal: GUTTER, paddingVertical: 16, overflow: 'hidden' },
  head: { flexDirection: 'row', gap: 16 },
  cover: { width: 112, height: 160, borderRadius: RADIUS.xl },
  lines: { flex: 1, gap: 12 },
  cards: { flexDirection: 'row', gap: 12 },
  card: { flex: 1 },
})
