import type { StoryDetail } from '@truyenoi/api/types'
import { StyleSheet, View } from 'react-native'
import { FONT_SIZE } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { Cover } from './Cover'

export function StoryHeader({ story }: { story: StoryDetail }) {
  return (
    <View style={styles.row}>
      <Cover src={story.coverUrl} adult={story.adult} style={styles.cover} />
      <Text accessibilityRole="header" style={styles.title}>{story.title}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16 },
  cover: { width: 96 },
  title: { flex: 1, fontSize: FONT_SIZE.xl.fontSize, lineHeight: 25, letterSpacing: -0.5, fontWeight: 800 },
})
