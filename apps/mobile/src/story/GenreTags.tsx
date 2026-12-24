import { genreTone } from '@truyenoi/api/genre-tone'
import type { Genre } from '@truyenoi/api/types'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Text, useTextScale } from '@/ui/Text'

const SHOWN = 2

/** One line with two genres and how many more there are. A name that does not fit wraps out of sight instead of being cut. */
export function GenreTags({ genres }: { genres: Genre[] }) {
  const { c } = useTheme()
  const scale = useTextScale()
  const more = genres.length - SHOWN
  return (
    <View style={styles.row}>
      <View style={[styles.tags, { height: 4 + FONT_SIZE.xs.lineHeight * scale }]}>
        {genres.slice(0, SHOWN).map((g) => {
          const tone = genreTone(g.slug)
          return (
            <View key={g.slug} style={[styles.tag, { backgroundColor: c[`g${tone}-bg`] }]}>
              <Text numberOfLines={1} style={[FONT_SIZE.xs, styles.text, { color: c[`g${tone}-fg`] }]}>{g.name}</Text>
            </View>
          )
        })}
      </View>
      {more > 0 && <View style={styles.more}><Text style={[FONT_SIZE.xs, styles.text, { color: c.mu }]}>+{more}</Text></View>}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  tags: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 4, overflow: 'hidden' },
  tag: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  more: { paddingHorizontal: 4, paddingVertical: 2 },
  text: { fontWeight: 600 },
})
