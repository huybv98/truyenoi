import { useQuery } from '@tanstack/react-query'
import { genreSchema, lenientArray } from '@truyenoi/api/schemas'
import { Pressable, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { ErrorState } from '@/ui/ErrorState'
import { Sheet } from '@/ui/Sheet'
import { Skeleton } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'

const genresSchema = lenientArray(genreSchema)

/** The genres load with the home screen, so they are there when the sheet opens. */
export function GenreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useTheme()
  const { data, errorUpdateCount, refetch } = useQuery({ queryKey: qk.genres, queryFn: ({ signal }) => api('/api/v1/genres', genresSchema, { signal }), staleTime: 3600_000 })
  return (
    <Sheet open={open} title="Thể loại" onClose={onClose}>
      {data ? (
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
      ) : errorUpdateCount > 0 ? <ErrorState onRetry={() => void refetch()} /> : (
        <View accessible accessibilityLabel="Đang tải" style={styles.list}>
          {[96, 120, 88, 104, 112, 96].map((width, i) => <Skeleton key={i} style={[styles.genre, { width }]} />)}
        </View>
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genre: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 999 },
  name: { fontWeight: 600 },
})
