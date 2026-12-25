import { useQuery } from '@tanstack/react-query'
import { lenientArray, storySummarySchema } from '@truyenoi/api/schemas'
import { isListen } from '@truyenoi/api/story-action'
import type { ReadMode, StoryDetail, StorySummary } from '@truyenoi/api/types'
import { router, useLocalSearchParams } from 'expo-router'
import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle'
import { useCallback, useRef, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Pressable, StyleSheet, View, type ListViewToken } from 'react-native'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
import { useRoom } from '@/listen/room'
import { openHref } from '@/nav/href'
import { SubHeader } from '@/nav/SubHeader'
import { ActionBar } from '@/story/ActionBar'
import { ChapterTab } from '@/story/ChapterTab'
import { InfoTab } from '@/story/InfoTab'
import { Rail } from '@/story/Rail'
import { SectionHeader } from '@/story/SectionHeader'
import { StoryCard } from '@/story/StoryCard'
import { StoryGate } from '@/story/StoryGate'
import { StoryHeader } from '@/story/StoryHeader'
import { useTheme } from '@/theme/ThemeProvider'
import { GUTTER } from '@/theme/tokens'
import { Segmented } from '@/ui/Segmented'
import { Text } from '@/ui/Text'

const TABS: { value: 'info' | 'chapters'; label: string }[] = [{ value: 'info', label: 'Thông tin' }, { value: 'chapters', label: 'Chương' }]
export const relatedSchema = lenientArray(storySummarySchema)

export default function StoryPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  return (
    <>
      <SubHeader title="Trang truyện" />
      <StoryGate slug={slug}>{(story, now) => <Story story={story} now={now} />}</StoryGate>
    </>
  )
}

function Story({ story, now }: { story: StoryDetail; now: Date }) {
  const { c } = useTheme()
  const room = useRoom()
  // The address says what is shown, as on the web: home's audio rail opens a story with ?mode=listen.
  const params = useLocalSearchParams<{ tab?: string; mode?: string }>()
  const tab = params.tab === 'chapters' ? 'chapters' : 'info'
  const mode: ReadMode = params.mode === 'listen' && isListen('listen', story) ? 'listen' : 'read'
  const { data: related = [] } = useQuery({
    queryKey: qk.related(story.slug),
    queryFn: ({ signal }) => api(`/api/v1/stories/${encodeURIComponent(story.slug)}/related`, relatedSchema, { signal }),
    staleTime: Infinity,
  })

  const list = useRef<FlatList<StorySummary[]>>(null)
  const tabTop = useRef(0)
  // The rail below moves by itself, but only while it can be seen.
  const [railInView, setRailInView] = useState(false)
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => setRailInView(viewableItems.length > 0), [])

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <FlatList
        ref={list}
        testID="story"
        data={related.length > 0 ? [related] : []}
        keyExtractor={() => 'related'}
        extraData={railInView}
        renderItem={({ item }) => (
          <View>
            <SectionHeader title="Cùng tác giả, cùng thể loại" />
            <Rail
              data={item}
              keyOf={(s) => s.id}
              renderItem={(s) => <StoryCard story={s} href={`/truyen/${s.slug}`} meta={s.author.id === story.author.id ? 'Cùng tác giả' : [`${s.chapterCount} chương`, s.genres[0]?.name].filter(Boolean).join(' · ')} />}
              visible={railInView}
            />
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.inset}>
            <StoryHeader story={story} />
            <Segmented label="Nội dung truyện" options={TABS} value={tab} onChange={(next) => router.setParams({ tab: next === 'info' ? undefined : next })} />
            <View onLayout={(e) => { tabTop.current = e.nativeEvent.layout.y }}>
              {tab === 'info' ? <InfoTab story={story} now={now} />
                : <ChapterTab story={story} mode={mode} now={now} onPage={(y) => list.current?.scrollToOffset({ offset: tabTop.current + y, animated: false })} />}
            </View>
            <Pressable accessibilityRole="link" onPress={() => openHref(`/truyen/${story.slug}/binh-luan`)} style={styles.comments}>
              <ChatCircleIcon size={18} color={c.fg} />
              <Text style={styles.commentsText}>Bình luận <Text style={[styles.count, { color: c.mu }]}>({story.commentCount})</Text></Text>
            </Pressable>
          </View>
        }
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={ANY_PART}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 32 + room }}
      />
      <ActionBar story={story} mode={mode} />
    </KeyboardAvoidingView>
  )
}

const ANY_PART = { itemVisiblePercentThreshold: 0 }

const styles = StyleSheet.create({
  fill: { flex: 1 },
  inset: { paddingHorizontal: GUTTER },
  comments: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 8 },
  commentsText: { fontWeight: 700 },
  count: { fontWeight: 400 },
})
