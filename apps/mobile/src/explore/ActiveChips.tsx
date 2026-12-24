import type { Genre, StoryQuery } from '@truyenoi/api/types'
import { Pressable, StyleSheet, View } from 'react-native'
import { STATUS_LABEL, TYPE_LABEL } from '@/story/StoryListItem'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Chip } from '@/ui/Chip'
import { Text } from '@/ui/Text'

export const CHAPTER_STEPS = [50, 100, 500, 1000]

interface ActiveFilter { key: string; label: string; clear: (q: StoryQuery) => StoryQuery }

/** The filters that are on, as the web counts and names them. The sort is an ordering, not a filter. */
export function activeFilters(q: StoryQuery, genres: Genre[]): ActiveFilter[] {
  const out: ActiveFilter[] = []
  if (q.type) out.push({ key: 'type', label: { ...TYPE_LABEL, audio: 'Audio' }[q.type], clear: (x) => ({ ...x, type: undefined }) })
  if (q.status) out.push({ key: 'status', label: STATUS_LABEL[q.status], clear: (x) => ({ ...x, status: undefined }) })
  if (q.translated) out.push({ key: 'translated', label: 'Truyện dịch', clear: (x) => ({ ...x, translated: undefined }) })
  if (q.editorPick) out.push({ key: 'editorPick', label: 'BTV đề cử', clear: (x) => ({ ...x, editorPick: undefined }) })
  for (const slug of q.genres ?? []) {
    out.push({
      key: `genre:${slug}`,
      label: genres.find((g) => g.slug === slug)?.name ?? slug,
      clear: (x) => ({ ...x, genres: x.genres?.filter((g) => g !== slug) }),
    })
  }
  if (q.minChapters !== undefined || q.maxChapters !== undefined) {
    const step = q.maxChapters === undefined && q.minChapters !== undefined && CHAPTER_STEPS.includes(q.minChapters)
    out.push({
      key: 'chapters',
      label: step ? `Trên ${q.minChapters} chương` : `${q.minChapters ?? 0} – ${q.maxChapters ?? '∞'} chương`,
      clear: (x) => ({ ...x, minChapters: undefined, maxChapters: undefined }),
    })
  }
  if (q.tag) out.push({ key: 'tag', label: `#${q.tag}`, clear: (x) => ({ ...x, tag: undefined }) })
  if (q.author) out.push({ key: 'author', label: `Tác giả: ${q.author}`, clear: (x) => ({ ...x, author: undefined }) })
  return out
}

/** `onReset` is left out while there is nothing it would change. */
export function ActiveChips({ filters, onChange, onReset }: {
  filters: ActiveFilter[]; onChange: (update: (q: StoryQuery) => StoryQuery) => void; onReset?: () => void
}) {
  const { c } = useTheme()
  if (!filters.length) return null
  return (
    <View style={styles.row}>
      {filters.map((f) => <Chip key={f.key} selected removable onPress={() => onChange(f.clear)}>{f.label}</Chip>)}
      {onReset && (
        <Pressable accessibilityRole="button" onPress={onReset} style={styles.reset}>
          <Text style={[FONT_SIZE.xs, styles.resetText, { color: c.ac }]}>Xóa hết</Text>
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingTop: 10 },
  reset: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 8 },
  resetText: { fontWeight: 600 },
})
