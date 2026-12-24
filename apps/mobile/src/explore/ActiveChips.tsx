import type { ActiveFilter } from '@truyenoi/api/story-filters'
import type { StoryQuery } from '@truyenoi/api/types'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Chip } from '@/ui/Chip'
import { Text } from '@/ui/Text'

/** `onReset` is left out while there is nothing it would change. */
export function ActiveChips({ filters, onChange, onReset }: {
  filters: ActiveFilter[]; onChange: (update: (q: StoryQuery) => StoryQuery) => void; onReset?: () => void
}) {
  const { c } = useTheme()
  if (!filters.length && !onReset) return null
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
