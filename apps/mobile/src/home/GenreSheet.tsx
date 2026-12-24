import { Pressable, StyleSheet, View } from 'react-native'
import { useGenres } from '@/api/genres'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { ErrorState } from '@/ui/ErrorState'
import { Sheet } from '@/ui/Sheet'
import { Skeleton } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'

/** The genres load with the home screen, so they are there when the sheet opens. */
export function GenreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useGenres()
  return <Sheet open={open} title="Thể loại" onClose={onClose}><GenreLinks onClose={onClose} /></Sheet>
}

/** All genres as links to their lists, for a sheet: choosing one closes it. */
export function GenreLinks({ onClose }: { onClose: () => void }) {
  const { c } = useTheme()
  const { data, errorUpdateCount, refetch } = useGenres()
  if (data) {
    return (
      <View style={styles.list}>
        {data.map((g) => (
          <Pressable
            key={g.slug}
            accessibilityRole="link"
            onPress={() => { onClose(); openHref(`/kham-pha?genres=${encodeURIComponent(g.slug)}`) }}
            style={[styles.genre, { backgroundColor: c.sf2 }]}
          >
            <Text style={[FONT_SIZE.sm, styles.name]}>{g.name}</Text>
          </Pressable>
        ))}
      </View>
    )
  }
  if (errorUpdateCount > 0) return <ErrorState onRetry={() => void refetch()} />
  return (
    <View accessible accessibilityLabel="Đang tải" style={styles.list}>
      {[96, 120, 88, 104, 112, 96].map((width, i) => <Skeleton key={i} style={[styles.genre, { width }]} />)}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genre: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 999 },
  name: { fontWeight: 600 },
})
