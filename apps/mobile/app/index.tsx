import { timeAgo } from '@truyenoi/api/format'
import { StyleSheet, View } from 'react-native'
import { FONT_SIZE } from '@/theme/tokens'
import { Text } from '@/ui/Text'

export default function Index() {
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={[FONT_SIZE['2xl'], styles.title]}>Truyện Ơi</Text>
      <Text>{timeAgo('2026-12-23T07:55:00Z', new Date('2026-12-23T08:00:00Z'))} trước</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontWeight: 700 },
})
