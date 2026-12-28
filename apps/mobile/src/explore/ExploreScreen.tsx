import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { activeFilters, PERIODS, SORTS } from '@truyenoi/api/story-filters'
import { PRESETS, toSearchParams, type ListKey } from '@truyenoi/api/story-query'
import type { Genre, StoryQuery, StorySummary } from '@truyenoi/api/types'
import type { Icon } from 'phosphor-react-native'
import { CaretDownIcon } from 'phosphor-react-native/src/icons/CaretDown'
import { FunnelSimpleIcon } from 'phosphor-react-native/src/icons/FunnelSimple'
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass'
import { RowsIcon } from 'phosphor-react-native/src/icons/Rows'
import { SquaresFourIcon } from 'phosphor-react-native/src/icons/SquaresFour'
import { useEffect, useRef, useState } from 'react'
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { useGenres } from '@/api/genres'
import { StoryCardSkeleton } from '@/story/StoryCard'
import { StoryGridItem } from '@/story/StoryGridItem'
import { StoryListItem, StoryRowSkeleton } from '@/story/StoryListItem'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { ErrorState } from '@/ui/ErrorState'
import { Input } from '@/ui/Input'
import { Segmented } from '@/ui/Segmented'
import { Text } from '@/ui/Text'
import { TOAST_FAILED, useToast } from '@/ui/Toast'
import { useTopOnTabPress } from '@/ui/use-reduced-motion'
import { ActiveChips } from './ActiveChips'
import { EmptySearch } from './EmptySearch'
import { FilterSheet } from './FilterSheet'
import { ListMenuSheet } from './ListMenuSheet'
import type { ListView } from './list-view'
import { useExplore } from './use-explore'

const VIEWS: { value: ListView; label: string; icon: Icon }[] = [
  { value: 'list', label: 'Danh sách dọc', icon: RowsIcon }, { value: 'grid', label: 'Dạng lưới', icon: SquaresFourIcon },
]
const COLUMNS = 3
/** Space between two columns; each cell brings half of it on either side. */
const GAP = 12

/** The filters without the search text, for comparing. */
const filtersOf = (q: StoryQuery): URLSearchParams => {
  const params = toSearchParams({ ...q, q: undefined })
  params.sort()
  return params
}
const same = (a: StoryQuery, b: StoryQuery): boolean => filtersOf(a).toString() === filtersOf(b).toString()

/** The web's title of a list that is no preset. */
function titleOf(query: StoryQuery, genres: Genre[]): string {
  const [genre] = query.genres ?? []
  const onlyGenre = !query.q && query.genres?.length === 1 && [...filtersOf(query).keys()].length === 1
  return (onlyGenre && genres.find((g) => g.slug === genre)?.name) || query.author || PRESETS.all.title
}

/** Stories with a search field and filters. It starts with `query`, or with the preset; "Xóa hết" goes back to the preset. */
export function ExploreScreen({ preset, query: initial }: { preset?: ListKey; query?: StoryQuery }) {
  const { c, shadow } = useTheme()
  const toast = useToast()
  const { data: genres = [] } = useGenres()
  const base = preset ? PRESETS[preset].query : {}
  const start = initial ?? base
  const explore = useExplore(start)
  const { query, items, total, loadedAt, now, status, view, apply } = explore
  const [sheet, setSheet] = useState<'filter' | 'menu' | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const [pulled, setPulled] = useState(false)

  const list = useRef<FlashListRef<StorySummary>>(null)
  useTopOnTabPress((animated) => list.current?.scrollToOffset({ offset: 0, animated }))
  const changing = status === 'changing'
  // When the filter changes, and again when its stories are here: the person may have scrolled the old ones meanwhile. And when
  // the list was loaded anew: what lies in the middle now is not what they were reading.
  useEffect(() => list.current?.scrollToOffset({ offset: 0, animated: false }), [query, changing, loadedAt])

  const title = preset && (same(query, start) || same(query, base)) ? PRESETS[preset].title : titleOf(query, genres)
  const filters = activeFilters(query, genres)
  const sort = query.sort ?? 'updated'
  // Only the sort by views has a period; the server ignores it otherwise, so the rows must not claim it either.
  const period = sort === 'views' ? query.period : undefined
  // A list of audio opens its stories in listen mode (platform spec 6.5).
  const audio = query.type === 'audio'

  const pull = async () => {
    setPulled(true)
    const done = await explore.reload()
    setPulled(false)
    if (!done) toast(TOAST_FAILED, 'error')
  }

  const header = (
    <View style={styles.inset}>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: sheet === 'menu' }} onPress={() => setSheet('menu')} style={styles.title}>
          <Text style={[FONT_SIZE.xl, styles.titleText]}>{title}</Text>
          <CaretDownIcon size={18} color={c.fg} />
        </Pressable>
        <View style={styles.tools}>
          <View style={styles.fill}>
            <Input
              label="Tìm theo từ khóa"
              labelHidden
              icon={MagnifyingGlassIcon}
              placeholder="Tìm theo từ khóa…"
              value={explore.text}
              onChangeText={explore.setText}
              returnKeyType="search"
              autoCorrect={false}
              style={{ fontSize: FONT_SIZE.sm.fontSize }}
            />
          </View>
          <Tool icon={FunnelSimpleIcon} label={filters.length ? `Bộ lọc (${filters.length})` : 'Bộ lọc'} expanded={sheet === 'filter'} badge={filters.length} onPress={() => setSheet('filter')} />
          <View role="group" accessibilityLabel="Kiểu hiển thị" style={[styles.views, { backgroundColor: c.sf, borderColor: c.line, ...shadow(1) }]}>
            {VIEWS.map((v) => <Tool key={v.value} icon={v.icon} label={v.label} selected={view === v.value} onPress={() => explore.setView(v.value)} />)}
          </View>
        </View>
      </View>
      <ActiveChips filters={filters} onChange={apply} onReset={same(query, base) ? undefined : () => apply(() => base)} />
      <Text style={[FONT_SIZE.xs, styles.count, { color: c.mu }]}>
        {total !== undefined && `${total} truyện · `}Sắp xếp: {SORTS.find((s) => s.value === sort)?.label}
      </Text>
      {sort === 'views' && (
        <View style={styles.periods}>
          <Segmented label="Xếp theo lượt đọc" options={PERIODS} value={period ?? 'all'} onChange={(v) => apply((q) => ({ ...q, period: v === 'all' ? undefined : v }))} />
        </View>
      )}
    </View>
  )

  const footer = (
    <View style={styles.inset}>
      {status === 'loading' && <View accessible accessibilityLabel="Đang tải"><Bones view={view} rows={4} /></View>}
      {status === 'more' && <Bones view={view} rows={view === 'grid' ? 1 : 2} />}
      <View accessibilityLiveRegion="polite" style={styles.foot}>
        {status === 'failed' ? <ErrorState onRetry={explore.retry} />
          : status === 'more' ? <Text style={[FONT_SIZE.body, { color: c.mu }]}>Đang tải thêm…</Text>
          : status === 'more-failed' ? (
            <>
              <Text style={[FONT_SIZE.body, { color: c.mu }]}>Không tải thêm được.</Text>
              <Button variant="outline" onPress={explore.loadMore}>Thử lại</Button>
            </>
          )
          : status !== 'end' ? null
          : items.length ? <Text style={[FONT_SIZE.body, { color: c.mu }]}>Đã hiện hết {total} truyện</Text>
          : <EmptySearch query={query} genres={genres} onChange={(next) => apply(() => next)} onClearSearch={() => explore.setText('')} />}
      </View>
    </View>
  )

  return (
    <>
      <FlashList
        // Rows and cells share no heights: with the ones of the other layout the first frames would jump.
        key={view}
        ref={list}
        testID="explore"
        accessibilityState={{ busy: changing }}
        data={items}
        keyExtractor={(s) => s.id}
        numColumns={view === 'grid' ? COLUMNS : 1}
        renderItem={({ item }) => (
          <View style={[view === 'grid' ? styles.cell : styles.row, changing && styles.old]}>
            {view === 'grid' ? <StoryGridItem story={item} audio={audio} /> : <StoryListItem story={item} metaKind={sort} period={period} now={now} audio={audio} />}
          </View>
        )}
        // It would follow a story to its new place when the filter changes, instead of staying at the top.
        maintainVisibleContentPosition={KEEP_PLACE}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        // One page until the person scrolls; then far ahead, so that a fast swipe does not outrun the network.
        onScrollBeginDrag={() => setScrolled(true)}
        onEndReachedThreshold={scrolled ? 8 : 0.5}
        // After a failure only the button asks again.
        onEndReached={() => { if (status !== 'more-failed') explore.loadMore() }}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void pull()} tintColor={c.ac} colors={[c.ac]} progressBackgroundColor={c.sf} />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.page}
      />
      <ListMenuSheet open={sheet === 'menu'} onClose={() => setSheet(null)} />
      <FilterSheet open={sheet === 'filter'} query={query} base={base} onApply={(next) => { setSheet(null); apply(() => next) }} onClose={() => setSheet(null)} />
    </>
  )
}

function Tool({ icon: IconCmp, label, selected, expanded, badge, onPress }: { icon: Icon; label: string; selected?: boolean; expanded?: boolean; badge?: number; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, expanded }}
      onPress={onPress}
      style={[styles.tool, selected && { backgroundColor: c.acs }]}
    >
      <IconCmp size={17} color={selected ? c.ac : c.mu} />
      {!!badge && (
        <View aria-hidden style={[styles.badge, { backgroundColor: c.acb }]}>
          <Text style={[FONT_SIZE['2xs'], styles.badgeText, { color: c['primary-foreground'] }]}>{badge}</Text>
        </View>
      )}
    </Pressable>
  )
}

function Bones({ view, rows }: { view: ListView; rows: number }) {
  return Array.from({ length: rows }, (_, row) => (view === 'list' ? <View key={row} style={styles.boneRow}><StoryRowSkeleton /></View> : (
    <View key={row} style={styles.boneCells}>
      {Array.from({ length: COLUMNS }, (_, i) => <View key={i} style={styles.fill}><StoryCardSkeleton /></View>)}
    </View>
  )))
}

const KEEP_PLACE = { disabled: true }

const styles = StyleSheet.create({
  // Half a gap less at the sides, which every cell brings itself; `inset` gives it back to what is not a cell.
  page: { paddingHorizontal: GUTTER - GAP / 2, paddingBottom: 32 },
  inset: { paddingHorizontal: GAP / 2 },
  row: { paddingHorizontal: GAP / 2, paddingBottom: 12 },
  cell: { paddingHorizontal: GAP / 2, paddingTop: 8, paddingBottom: 8 },
  old: { opacity: 0.6 },
  boneRow: { paddingBottom: 12 },
  boneCells: { flexDirection: 'row', gap: GAP, paddingVertical: 8 },
  fill: { flex: 1 },
  head: { gap: 10, paddingTop: 14 },
  title: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  titleText: { flexShrink: 1, fontWeight: 800, letterSpacing: -0.5 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tool: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.lg },
  badge: { position: 'absolute', top: 4, right: 4, minWidth: 16, alignItems: 'center', paddingHorizontal: 4, borderRadius: 999 },
  badgeText: { fontWeight: 700 },
  views: { flexDirection: 'row', borderWidth: 1, borderRadius: RADIUS.lg },
  count: { marginTop: 10, marginBottom: 4 },
  periods: { paddingBottom: 4 },
  foot: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16 },
})
