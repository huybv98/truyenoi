import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { formatDuration } from '@truyenoi/api/format'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { CHAPTER_PAGE, chaptersQuery } from '@/story/chapters-query'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Sheet } from '@/ui/Sheet'
import { Text, useRowLines } from '@/ui/Text'

type Props = { slug: string; current: number; total: number; onPick: (n: number) => void }

/** The chapters that have audio, by pages of the whole contents. */
export function ListenToc({ open, onClose, onPick, ...props }: Props & { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title={`Danh sách chương · ${props.total} chương`} onClose={onClose}>
      <Toc {...props} onPick={(n) => { onClose(); onPick(n) }} />
    </Sheet>
  )
}

function Toc({ slug, current, total, onPick }: Props) {
  const { c } = useTheme()
  const lines = useRowLines()
  const [page, setPage] = useState(Math.ceil(current / CHAPTER_PAGE))
  const { data, isError, isFetching, refetch } = useQuery({ ...chaptersQuery(slug, page), placeholderData: keepPreviousData })
  const last = Math.max(1, Math.ceil(total / CHAPTER_PAGE))
  return (
    <View>
      {isError && !isFetching && (
        <View style={styles.failed}>
          <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.sm, { color: c.mu }]}>Không tải được danh sách chương.</Text>
          <Button variant="outline" onPress={() => void refetch()}>Thử lại</Button>
        </View>
      )}
      {!data && isFetching && <Text style={[FONT_SIZE.sm, { color: c.mu }]}>Đang tải…</Text>}
      {data?.items.filter(({ hasAudio }) => hasAudio).map(({ n, title, audioDurationSec }) => (
        <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: n === current }} onPress={() => onPick(n)} style={[styles.row, { borderColor: c.bd }]}>
          <Text numberOfLines={lines} style={[FONT_SIZE.sm, styles.title, n === current && [styles.current, { color: c.ac }]]}>Chương {n}: {title}</Text>
          <Text style={[FONT_SIZE.xs, { color: c.mu }]}>{formatDuration(audioDurationSec ?? 0)}</Text>
        </Pressable>
      ))}
      <View style={styles.pages}>
        <Button variant="outline" disabled={page <= 1} onPress={() => setPage(page - 1)}>Trang trước</Button>
        <Text style={[FONT_SIZE.xs, { color: c.mu }]}>{page}/{last}</Text>
        <Button variant="outline" disabled={page >= last} onPress={() => setPage(page + 1)}>Trang sau</Button>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  failed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingVertical: 8 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1 },
  title: { flex: 1 },
  current: { fontWeight: 600 },
  // 16 above, for the accent room of the text between the buttons.
  pages: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 16 },
})
