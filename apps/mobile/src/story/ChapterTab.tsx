import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { timeAgo } from '@truyenoi/api/format'
import { chapterListItemSchema, lenientPage } from '@truyenoi/api/schemas'
import { chapterHref, currentChapter } from '@truyenoi/api/story-action'
import type { ChapterListItem, ReadMode, StoryDetail } from '@truyenoi/api/types'
import { ArrowsDownUpIcon } from 'phosphor-react-native/src/icons/ArrowsDownUp'
import { LockIcon } from 'phosphor-react-native/src/icons/Lock'
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass'
import { useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { useRefetchOnFocus } from '@/api/focus'
import { qk } from '@/api/queries'
import { useDebounced } from '@/explore/use-debounced'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, RADIUS } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Text } from '@/ui/Text'
import { Pager } from './Pager'

const PAGE_SIZE = 50
const MINUTE = 60_000
const pageSchema = lenientPage(chapterListItemSchema)

/** One page of chapters at a time, as many as are mounted at once. `onPage` gets how far down in here the list begins. */
export function ChapterTab({ story, mode, now, onPage }: { story: StoryDetail; mode: ReadMode; now: Date; onPage: (y: number) => void }) {
  const { c } = useTheme()
  const { slug } = story
  const [text, setText] = useState('')
  const [sort, setSort] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(1)
  const listTop = useRef(0)

  const typed = text.trim()
  const q = useDebounced(typed, 300)
  // Another search starts at its first page, but not before it is asked: that would load page 1 of the old one.
  const [lastQ, setLastQ] = useState(q)
  if (q !== lastQ) {
    setLastQ(q)
    setPage(1)
  }

  const queryKey = useMemo(() => qk.chapters(slug, page, sort, q), [slug, page, sort, q])
  const { data, dataUpdatedAt, isPlaceholderData, isFetching, isError, refetch } = useQuery({
    queryKey,
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ sort, page: String(page), pageSize: String(PAGE_SIZE), ...(q && { q }) })
      return api(`/api/v1/stories/${encodeURIComponent(slug)}/chapters?${params}`, pageSchema, { signal })
    },
    placeholderData: keepPreviousData,
    staleTime: MINUTE,
  })
  useRefetchOnFocus(queryKey, MINUTE)

  const searching = typed !== ''
  const loading = typed !== q || isPlaceholderData || (!data && isFetching)
  const failed = !data && isError && !loading
  // Without an answer the pages of the whole list are still known, and lead away from the one that failed.
  const total = data?.total ?? (searching ? undefined : story.chapterCount)
  const pages = Math.max(1, Math.ceil((total ?? 0) / PAGE_SIZE))
  const current = currentChapter(mode, story)
  const rows = (chapters: ChapterListItem[], at: Date) => <Rows chapters={chapters} slug={slug} mode={mode} current={current} now={at} />

  return (
    <View>
      <View style={styles.search}>
        <Input
          label="Tìm chương" labelHidden icon={MagnifyingGlassIcon} placeholder="Tìm theo số chương hoặc tên chương"
          value={text} onChangeText={setText} returnKeyType="search" autoCorrect={false}
        />
      </View>
      {!searching && story.latestChapters.length > 0 && (
        <>
          <Text accessibilityRole="header" style={[styles.title, styles.latest]}>Chương mới nhất</Text>
          {rows(story.latestChapters, now)}
        </>
      )}
      <View onLayout={(e) => { listTop.current = e.nativeEvent.layout.y }}>
        <View style={styles.head}>
          <Text accessibilityRole="header" style={[styles.title, styles.fill]}>{!searching ? 'Danh sách chương' : total === undefined ? 'Kết quả tìm kiếm' : `Kết quả tìm kiếm (${total})`}</Text>
          <Pressable accessibilityRole="button" onPress={() => { setSort(sort === 'asc' ? 'desc' : 'asc'); setPage(1) }} style={styles.sort}>
            <ArrowsDownUpIcon size={15} color={c.ac} />
            <Text style={[FONT_SIZE.body, styles.sortText, { color: c.ac }]}>{sort === 'asc' ? 'Mới nhất' : 'Cũ nhất'}</Text>
          </Pressable>
        </View>
        <View accessibilityLiveRegion="polite">
          {(loading || failed) && <Text style={[FONT_SIZE.body, { color: c.mu }]}>{loading ? 'Đang tải…' : 'Không tải được danh sách chương, vui lòng thử lại.'}</Text>}
        </View>
        {failed && <Button variant="outline" onPress={() => void refetch()} style={styles.retry}>Thử lại</Button>}
        {/* Rows kept from another page have no loading time: dataUpdatedAt is that of the page to come, 0 until it is here. */}
        {data && (data.items.length ? <View testID="chapters">{rows(data.items, isPlaceholderData ? now : new Date(dataUpdatedAt))}</View> : <Text style={[styles.none, { color: c.mu }]}>Không tìm thấy chương phù hợp.</Text>)}
        {pages > 1 && <Pager page={page} pages={pages} onGo={(n) => { setPage(n); onPage(listTop.current) }} />}
      </View>
    </View>
  )
}

function Rows({ chapters, slug, mode, current, now }: { chapters: ChapterListItem[]; slug: string; mode: ReadMode; current: number | null; now: Date }) {
  const { c, shadow } = useTheme()
  const verb = mode === 'listen' ? 'nghe' : 'đọc'
  return (
    <View style={[styles.card, { backgroundColor: c.sf, borderColor: c.line, ...shadow(3) }]}>
      {chapters.map((chapter, i) => {
        const here = chapter.n === current
        const done = current !== null && chapter.n < current
        return (
          <Pressable
            key={chapter.n}
            accessibilityRole="link"
            onPress={() => openHref(chapterHref(mode, slug, chapter))}
            style={[styles.row, i > 0 && { borderTopWidth: 1, borderColor: c.bd }, done && styles.done]}
          >
            <Text numberOfLines={1} style={[styles.fill, here && [styles.here, { color: c.ac }]]}>Chương {chapter.n}: {chapter.title}{here && ` · đang ${verb}`}</Text>
            {/* No price: the app sells nothing and does not say where one can pay. */}
            {chapter.locked ? <View role="img" accessibilityLabel="Đã khóa"><LockIcon size={13} color={c.mu} /></View>
              : <Text style={[FONT_SIZE.body, { color: c.mu }]}>{done ? `Đã ${verb}` : timeAgo(chapter.publishedAt, now)}</Text>}
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  search: { paddingTop: 14 },
  title: { fontWeight: 700 },
  // A margin, not padding: the accent room of Text would lie over the search field.
  latest: { marginTop: 20, paddingBottom: 4 },
  // 8 below, for the accent room of the text that follows the button.
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 20, paddingBottom: 8 },
  fill: { flex: 1 },
  sort: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  sortText: { fontWeight: 600 },
  retry: { alignSelf: 'flex-start', marginTop: 8 },
  none: { paddingTop: 12 },
  card: { borderWidth: 1, borderRadius: RADIUS['2xl'] },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8 },
  done: { opacity: 0.6 },
  here: { fontWeight: 600 },
})
