import { useQuery } from '@tanstack/react-query'
import { lenientArray, libraryItemSchema } from '@truyenoi/api/schemas'
import { STATUS_LABEL, TYPE_LABEL } from '@truyenoi/api/story-filters'
import type { LibraryItem } from '@truyenoi/api/types'
import { useNavigation } from 'expo-router'
import { BookOpenIcon } from 'phosphor-react-native/src/icons/BookOpen'
import { useEffect, useRef, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'
import { openHref } from '@/nav/href'
import { Cover } from '@/story/Cover'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { ErrorState } from '@/ui/ErrorState'
import { Segmented } from '@/ui/Segmented'
import { Skeleton } from '@/ui/Skeleton'
import { Text, useRowLines } from '@/ui/Text'
import { TOAST_FAILED, useToast } from '@/ui/Toast'
import { useTopOnTabPress } from '@/ui/use-reduced-motion'

type Tab = 'reading' | 'following'

const MINUTE = 60_000
const KEYS = { reading: qk.shelf('reading'), following: qk.shelf('following') }
export const itemsSchema = lenientArray(libraryItemSchema)

/** One tab: loaded again on return after a minute, and whenever something invalidates the library. */
function useShelf(tab: Tab) {
  const queryKey = KEYS[tab]
  const shelf = useQuery({ queryKey, queryFn: ({ signal }) => api(`/api/v1/me/library?tab=${tab}`, itemsSchema, { signal }), staleTime: MINUTE })
  useRefetchOnFocus(queryKey, MINUTE)
  return shelf
}

/** The library screen: the web's two tabs on a phone. */
export function LibraryList() {
  const { c } = useTheme()
  const [tab, setTab] = useState<Tab>('reading')
  const shelves = { reading: useShelf('reading'), following: useShelf('following') }
  const { data: items, errorUpdateCount } = shelves[tab]
  const reload = () => Promise.all([shelves.reading.refetch(), shelves.following.refetch()])
  const [pulled, setPulled] = useState(false)
  const pull = async () => {
    setPulled(true)
    await reload()
    setPulled(false)
  }
  const list = useRef<FlatList<LibraryItem>>(null)
  useTopOnTabPress((animated) => list.current?.scrollToOffset({ offset: 0, animated }))

  const toast = useToast()
  const navigation = useNavigation()
  // By the time of the failure, since the flag stays set from one to the next; and once both tabs have their answer, so that
  // one reload says it once.
  const busy = shelves.reading.isFetching || shelves.following.isFetching
  const failedAt = Math.max(shelves.reading.errorUpdatedAt, shelves.following.errorUpdatedAt)
  const failedReload = shelves.reading.isRefetchError || shelves.following.isRefetchError
  const reported = useRef(failedAt)
  useEffect(() => {
    if (busy || failedAt === reported.current) return
    reported.current = failedAt
    // Another screen can ask for the reload; nobody waits for it there.
    if (failedReload && navigation.isFocused()) toast(TOAST_FAILED, 'error')
  }, [busy, failedAt, failedReload, navigation, toast])

  const label = (name: string, of: Tab) => (shelves[of].data ? `${name} (${shelves[of].data.length})` : name)
  return (
    <FlatList
      ref={list}
      testID="library"
      data={items}
      keyExtractor={({ story }) => story.id}
      renderItem={({ item }) => <Row item={item} tab={tab} />}
      ListHeaderComponent={
        <Segmented label="Tủ truyện" value={tab} onChange={setTab} options={[{ value: 'reading', label: label('Đang đọc', 'reading') }, { value: 'following', label: label('Theo dõi', 'following') }]} />
      }
      ListHeaderComponentStyle={styles.header}
      ListEmptyComponent={
        items ? (
          <EmptyState icon={BookOpenIcon} title={tab === 'reading' ? 'Chưa đọc truyện nào.' : 'Chưa theo dõi truyện nào.'}>
            <Button variant="outline" onPress={() => openHref('/kham-pha')}>Khám phá truyện</Button>
          </EmptyState>
        ) : errorUpdateCount > 0 ? <ErrorState onRetry={() => void reload()} /> : <Bones />
      }
      refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void pull()} tintColor={c.ac} colors={[c.ac]} progressBackgroundColor={c.sf} />}
      contentContainerStyle={styles.page}
    />
  )
}

/** The whole row opens the story page, as on the web: no buttons, no arrows, no time. */
function Row({ item: { story, readChapter, newChapters }, tab }: { item: LibraryItem; tab: Tab }) {
  const { c, shadow } = useTheme()
  const lines = useRowLines()
  const muted = [FONT_SIZE.xs, { color: c.mu }]
  const pct = readChapter !== null && story.chapterCount > 0 ? Math.min(100, Math.round((readChapter / story.chapterCount) * 100)) : 0
  return (
    <Pressable
      testID="library-row"
      accessibilityRole="link"
      onPress={() => openHref(`/truyen/${story.slug}`)}
      style={[styles.row, { backgroundColor: c.sf, borderColor: c.line }, shadow(3)]}
    >
      <Cover src={story.coverUrl} adult={story.adult} radius={RADIUS.md} style={styles.cover} />
      <View style={styles.body}>
        <Text numberOfLines={lines} style={styles.title}>{story.title}</Text>
        <Text numberOfLines={lines} style={muted}>{TYPE_LABEL[story.type]} · {STATUS_LABEL[story.status]}</Text>
        {tab === 'reading' ? (
          <>
            <Text style={muted}>Đang đọc: {readChapter ?? 0}/{story.chapterCount} chương</Text>
            <View aria-hidden style={[styles.track, { backgroundColor: c.sf2 }]}><View style={[styles.done, { width: `${pct}%`, backgroundColor: c.ac }]} /></View>
          </>
        ) : newChapters > 0 ? (
          <View style={[styles.pill, { backgroundColor: c.acs }]}><Text style={[FONT_SIZE.xs, styles.pillText, { color: c.ac }]}>{newChapters} chương mới</Text></View>
        ) : (
          <Text style={muted}>Mới nhất: chương {story.chapterCount}</Text>
        )}
      </View>
    </Pressable>
  )
}

function Bones() {
  return (
    <View accessible accessibilityLabel="Đang tải" style={styles.bones}>
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} style={styles.bone} />)}
    </View>
  )
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: GUTTER, paddingBottom: 32, gap: 12 },
  // With the gap: 16 above the first row.
  header: { marginBottom: 4 },
  row: { flexDirection: 'row', gap: 12, padding: 12, borderWidth: 1, borderRadius: RADIUS['2xl'] },
  cover: { width: 72, height: 96 },
  body: { flex: 1, justifyContent: 'center', gap: 6 },
  title: { fontSize: FONT_SIZE.base.fontSize, lineHeight: 22, fontWeight: 700 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  done: { height: '100%' },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillText: { fontWeight: 600 },
  bones: { gap: 12 },
  // A row: the cover, its padding and border.
  bone: { height: 122, borderRadius: RADIUS['2xl'] },
})
