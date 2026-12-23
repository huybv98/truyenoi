import { timeAgo } from '@truyenoi/api/format'
import { useTheme } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'

export default function Index() {
  const { colors } = useTheme()
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Truyện Ơi</Text>
      <Text style={{ color: colors.text }}>{timeAgo('2026-12-23T07:55:00Z', new Date('2026-12-23T08:00:00Z'))} trước</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 24, fontWeight: 700 },
})
