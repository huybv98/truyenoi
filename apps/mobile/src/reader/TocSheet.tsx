import { useInfiniteQuery } from '@tanstack/react-query'
import { chapterListItemSchema, lenientPage } from '@truyenoi/api/schemas'
import { useEffect, useMemo, useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Input } from '@/ui/Input'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'

const PAGE_SIZE = 50
const MINUTE = 60_000
const ROW = 44
export const pageSchema = lenientPage(chapterListItemSchema)

type Props = { slug: string; current: number; total: number; onPick: (n: number) => void }

/** The contents of every reader. It opens at chapter `current`; `onPick` can get that one too. */
export function TocSheet({ open, onClose, onPick, ...props }: Props & { open: boolean; onClose: () => void }) {
  return (
    <Sheet list open={open} title="Mục lục" onClose={onClose}>
      <Toc {...props} onPick={(n) => { onClose(); onPick(n) }} />
    </Sheet>
  )
}

function Toc({ slug, current, total, onPick }: Props) {
  const { c } = useTheme()
  const { bottom } = useSafeAreaInsets()
  const start = Math.max(1, Math.ceil(current / PAGE_SIZE))
  const { data, isError, isFetching, refetch, hasNextPage, hasPreviousPage, fetchNextPage, fetchPreviousPage, isFetchNextPageError, isFetchPreviousPageError } = useInfiniteQuery({
    queryKey: qk.toc(slug, start),
    queryFn: ({ pageParam, signal }) => api(`/api/v1/stories/${encodeURIComponent(slug)}/chapters?page=${pageParam}&pageSize=${PAGE_SIZE}`, pageSchema, { signal }),
    initialPageParam: start,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    getPreviousPageParam: (first) => (first.page > 1 ? first.page - 1 : undefined),
    staleTime: MINUTE,
  })
  // By number: a chapter that is published or removed meanwhile moves others to the next page.
  const chapters = useMemo(() => [...new Map(data?.pages.flatMap((page) => page.items).map((chapter) => [chapter.n, chapter])).values()], [data])

  // Numbers can have gaps: then the chapter stands on an earlier page than its number says.
  const early = hasPreviousPage && !(chapters.length > 0 && chapters[0].n <= current)
  const search = early && !isFetching && !isFetchPreviousPageError
  useEffect(() => { if (search) void fetchPreviousPage() }, [search, fetchPreviousPage])

  // Not while another page is on its way, which it would cancel: the list asks again when that one is there.
  const older = () => { if (hasPreviousPage) void fetchPreviousPage({ cancelRefetch: false }) }
  const newer = () => { if (hasNextPage) void fetchNextPage({ cancelRefetch: false }) }
  const retry = isFetchPreviousPageError ? older : isFetchNextPageError ? newer : isError ? () => void refetch() : null

  return (
    <>
      <Jump total={total} onJump={onPick} />
      {retry && !isFetching && (
        <View style={styles.failed}>
          <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.sm, { color: c.mu }]}>Không tải được danh sách chương.</Text>
          <Button variant="outline" onPress={retry}>Thử lại</Button>
        </View>
      )}
      {!data || early ? isFetching && <Text style={[FONT_SIZE.sm, styles.loading, { color: c.mu }]}>Đang tải…</Text> : (
        // Rows of one height, so that it can open anywhere at once.
        <FlatList
          testID="toc-list"
          data={chapters}
          keyExtractor={({ n }) => String(n)}
          getItemLayout={(_, index) => ({ length: ROW, offset: index * ROW, index })}
          initialScrollIndex={Math.max(0, chapters.filter(({ n }) => n <= current).length - 1)}
          // Chapters that come above do not push away those in sight.
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item: { n, title } }) => (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: n === current }} onPress={() => onPick(n)} style={[styles.row, { borderColor: c.bd }]}>
              <Text numberOfLines={1} style={[FONT_SIZE.sm, n === current && [styles.current, { color: c.ac }]]}>Chương {n}: {title}</Text>
            </Pressable>
          )}
          onStartReached={older}
          onStartReachedThreshold={1}
          onEndReached={newer}
          onEndReachedThreshold={1}
          style={styles.list}
          contentContainerStyle={{ paddingBottom: bottom }}
        />
      )}
    </>
  )
}

function Jump({ total, onJump }: { total: number; onJump: (n: number) => void }) {
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)
  const jump = () => {
    const n = /^\d+$/.test(text.trim()) ? Number(text) : 0
    if (n >= 1 && n <= total) onJump(n)
    else setWrong(true)
  }
  return (
    <View style={styles.jump}>
      <View style={styles.field}>
        <Input
          label="Số chương" labelHidden placeholder={`Đi tới chương (1–${total})`} keyboardType="number-pad" returnKeyType="go"
          value={text} onChangeText={(now) => { setText(now); setWrong(false) }} onSubmitEditing={jump} error={wrong ? `Nhập số từ 1 đến ${total}` : null}
        />
      </View>
      <Button variant="outline" onPress={jump}>Đi</Button>
    </View>
  )
}

const styles = StyleSheet.create({
  // 8 below, for the accent room of the text that may follow.
  jump: { flexDirection: 'row', gap: 8, paddingHorizontal: GUTTER, paddingBottom: 8 },
  field: { flex: 1 },
  list: { flex: 1 },
  row: { height: ROW, justifyContent: 'center', marginHorizontal: GUTTER, borderBottomWidth: 1 },
  current: { fontWeight: 600 },
  loading: { margin: GUTTER },
  failed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, paddingVertical: 8 },
})
