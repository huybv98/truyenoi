/* Lucian UX/UI Prompt #092 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#092 */
import { useQuery } from '@tanstack/react-query'
import { activeFilters } from '@truyenoi/api/story-filters'
import type { Genre, StoryQuery } from '@truyenoi/api/types'
import { ArrowRightIcon } from 'phosphor-react-native/src/icons/ArrowRight'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'
import { qk } from '@/api/queries'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'
import { useReducedMotion } from '@/ui/use-reduced-motion'
import { countStories } from './count-stories'

/** No results: says why, and offers the best two of the filters to drop, with what each would bring. */
export function EmptySearch({ query, genres, onChange, onClearSearch }: {
  query: StoryQuery; genres: Genre[]; onChange: (q: StoryQuery) => void; onClearSearch: () => void
}) {
  const { c } = useTheme()
  const filters = activeFilters(query, genres)
  const { data: totals } = useQuery({
    queryKey: [...qk.storyCount(query), 'without'],
    // A failed count only hides that suggestion.
    queryFn: ({ signal }) => Promise.all(filters.map((f) => countStories(f.clear(query), signal).catch(() => 0))),
    enabled: filters.length > 0,
  })
  const options = filters.map((f, i) => ({ ...f, total: totals?.[i] ?? 0 })).filter((o) => o.total > 0).sort((a, b) => b.total - a.total).slice(0, 2)
  return (
    <View style={styles.box}>
      <Art />
      <Text style={styles.text}>
        {filters.length ? 'Không có truyện nào khớp bộ lọc. Thử bỏ bớt điều kiện.' : query.q ? `Không tìm thấy truyện nào cho “${query.q}”.` : 'Chưa có truyện nào.'}
      </Text>
      {!filters.length && query.q && <Button variant="outline" onPress={onClearSearch}>Xóa từ khóa</Button>}
      {options.length > 0 && (
        <View style={styles.options}>
          {options.map((o) => (
            <Pressable
              key={o.key}
              accessibilityRole="button"
              accessibilityLabel={`Bỏ ${o.label} · ${o.total} truyện`}
              onPress={() => onChange(o.clear(query))}
              style={[styles.option, { backgroundColor: c.sf2 }]}
            >
              <View style={[styles.dropped, { backgroundColor: c.sf, borderColor: c.bd }]}>
                <Text numberOfLines={1} style={[styles.droppedText, { textDecorationColor: c.destructive }]}>{o.label}</Text>
              </View>
              <Text style={[FONT_SIZE.body, styles.total, { color: c.ac }]}>{o.total} truyện</Text>
              <ArrowRightIcon size={15} color={c.mu} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  )
}

/** A magnifying glass that looks along three shelves. */
function Art() {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  return (
    <View aria-hidden style={styles.art}>
      <Svg viewBox="0 0 150 92" style={StyleSheet.absoluteFill}>
        <Path d="M8 30h134M8 56h134M8 82h134" stroke={c.bd} strokeWidth={3} strokeLinecap="round" strokeDasharray="2 9" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, styles.lens, !reduced && scan]}>
        <Svg viewBox="0 0 150 92" style={styles.art}>
          <Circle cx={34} cy={38} r={20} fill={c.acb} fillOpacity={0.12} stroke={c.fg} strokeWidth={5} />
          <Path d="M24 30a12 12 0 0 1 8-5" stroke={c['primary-foreground']} strokeOpacity={0.7} strokeWidth={3} strokeLinecap="round" fill="none" />
          <Path d="M48 52l14 14" stroke={c.fg} strokeWidth={7} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  )
}

const at = (x: number, y: number, turn: number) => ({ transform: [{ translateX: x }, { translateY: y }, { rotate: `${turn}deg` }] })
const scan = {
  animationName: { '0%': at(0, 0, 0), '25%': at(46, 10, 8), '50%': at(78, -4, -4), '75%': at(30, -8, -10), '100%': at(0, 0, 0) },
  animationDuration: 3600,
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
} as const

// Sizes of the web's empty-search.css, which stand outside the shared scale.
const styles = StyleSheet.create({
  box: { width: '100%', maxWidth: 340, alignSelf: 'center', alignItems: 'center', gap: 10, paddingTop: 4 },
  art: { width: 150, height: 92 },
  lens: { transformOrigin: 'top left' },
  text: { fontSize: 16.5, lineHeight: 24, letterSpacing: -0.58, fontWeight: 800, textAlign: 'center' },
  options: { alignSelf: 'stretch', gap: 6, marginTop: 4 },
  option: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, paddingRight: 12, borderRadius: 14 },
  dropped: { flexShrink: 1, minHeight: 28, justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderRadius: 999 },
  droppedText: { fontSize: 12.5, lineHeight: 18, fontWeight: 700, textDecorationLine: 'line-through' },
  total: { flexGrow: 1, fontWeight: 700 },
})
