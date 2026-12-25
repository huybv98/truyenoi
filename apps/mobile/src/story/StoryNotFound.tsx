import { useQuery } from '@tanstack/react-query'
import { addressWords, findSimilar } from '@truyenoi/api/not-found'
import { lenientPage, storySummarySchema } from '@truyenoi/api/schemas'
import { ArrowRightIcon } from 'phosphor-react-native/src/icons/ArrowRight'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { api } from '@/api/client'
import { qk } from '@/api/queries'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { GUTTER, RADIUS } from '@/theme/tokens'
import { NotFoundCard } from '@/ui/NotFoundCard'
import { Text, useRowLines } from '@/ui/Text'

export const pageSchema = lenientPage(storySummarySchema)

/** For a story that does not exist (any more): up to three with a name like its address. */
export function StoryNotFound({ slug }: { slug: string }) {
  const { c } = useTheme()
  const lines = useRowLines()
  const words = addressWords(slug)
  // A failed lookup only hides the suggestions; the way home stays.
  const { data = [] } = useQuery({
    queryKey: qk.similar(words),
    queryFn: ({ signal }) => findSimilar(words, async (q) => (await api(`/api/v1/stories?${new URLSearchParams({ q, pageSize: '3' })}`, pageSchema, { signal })).items),
    enabled: words !== '',
  })
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <NotFoundCard onHome={() => openHref('/')}>
        {data.length > 0 && (
          <View style={styles.similar}>
            <Text style={[styles.label, { color: c.mu }]}>Có thể bạn đang tìm</Text>
            {data.map((story) => (
              <Pressable key={story.id} accessibilityRole="link" onPress={() => openHref(`/truyen/${story.slug}`, 'replace')} style={styles.row}>
                <Text numberOfLines={lines} style={styles.title}>{story.title}</Text>
                <ArrowRightIcon size={16} color={c.mu} />
              </Pressable>
            ))}
          </View>
        )}
      </NotFoundCard>
    </ScrollView>
  )
}

// Sizes of the web's not-found.css, which stand outside the shared scale.
const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: GUTTER, paddingVertical: 32 },
  similar: { marginTop: 16 },
  label: { marginBottom: 8, paddingHorizontal: 4, fontSize: 12, lineHeight: 20, fontWeight: 700 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.lg },
  title: { flex: 1, fontSize: 13.5, lineHeight: 20, fontWeight: 700 },
})
