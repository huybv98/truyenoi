import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useRef, useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View, type ListViewToken } from 'react-native'
import { qk } from '@/api/queries'
import { GenreSheet } from '@/home/GenreSheet'
import { HomeSkeleton } from '@/home/HomeSkeleton'
import { homeSections, type Section } from '@/home/sections'
import { useHomeFeed } from '@/home/use-home-feed'
import { SectionHeader } from '@/story/SectionHeader'
import { useTheme } from '@/theme/ThemeProvider'
import { GUTTER } from '@/theme/tokens'
import { ErrorState } from '@/ui/ErrorState'
import { useTopOnTabPress } from '@/ui/use-reduced-motion'

export default function HomeScreen() {
  // Up here: the quick links work while the page loads, and the sheet must not close when it has.
  const [genres, setGenres] = useState(false)
  const openGenres = useCallback(() => setGenres(true), [])
  return (
    <>
      <Feed onOpenGenres={openGenres} />
      <GenreSheet open={genres} onClose={() => setGenres(false)} />
    </>
  )
}

function Feed({ onOpenGenres }: { onOpenGenres: () => void }) {
  const { c } = useTheme()
  const { data: feed, dataUpdatedAt, errorUpdateCount, refetch } = useHomeFeed()
  const queries = useQueryClient()
  const [pulled, setPulled] = useState(false)
  // Sections in view: only these move by themselves.
  const [inView, setInView] = useState<string[]>([])
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => setInView(viewableItems.map(({ key }) => key)), [])
  const list = useRef<FlatList<Section>>(null)
  useTopOnTabPress((animated) => list.current?.scrollToOffset({ offset: 0, animated }))
  const sections = useMemo(() => feed && homeSections(feed, new Date(dataUpdatedAt), onOpenGenres), [feed, dataUpdatedAt, onOpenGenres])

  // Stays during a retry, which it reports itself.
  if (!sections && errorUpdateCount > 0) return <View style={styles.failed}><ErrorState onRetry={() => void refetch()} /></View>
  if (!sections) return <HomeSkeleton onOpenGenres={onOpenGenres} />

  const pull = async () => {
    setPulled(true)
    await Promise.all([refetch(), queries.refetchQueries({ queryKey: qk.notifications })])
    setPulled(false)
  }
  return (
    <FlatList
      ref={list}
      testID="home"
      data={sections}
      extraData={inView}
      renderItem={({ item }) => (
        <View>
          {item.title && <SectionHeader title={item.title} href={item.href} />}
          {item.body(inView.includes(item.key))}
        </View>
      )}
      // About one screen; the rest mounts as it comes near, so the pictures do not all load at once.
      initialNumToRender={4}
      windowSize={5}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={ANY_PART}
      refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void pull()} tintColor={c.ac} colors={[c.ac]} progressBackgroundColor={c.sf} />}
      contentContainerStyle={styles.page}
    />
  )
}

const ANY_PART = { itemVisiblePercentThreshold: 0 }

const styles = StyleSheet.create({
  page: { paddingBottom: 32 },
  failed: { flex: 1, justifyContent: 'center', padding: GUTTER },
})
