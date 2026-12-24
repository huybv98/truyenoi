import { listHref, PRESETS, type ListKey } from '@truyenoi/api/story-query'
import { Pressable, StyleSheet, View } from 'react-native'
import { GenreLinks } from '@/home/GenreSheet'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'

// Order and grouping of the web's menu.
const MENU: (ListKey | '-')[] = ['hot', 'done', 'updated', 'dich', '-', 'comic', 'audio']

export function ListMenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useTheme()
  return (
    <Sheet open={open} title="Danh sách" onClose={onClose}>
      {MENU.map((key) => (key === '-' ? <View key={key} style={[styles.line, { backgroundColor: c.bd }]} /> : (
        <Pressable key={key} accessibilityRole="link" onPress={() => { onClose(); openHref(listHref(key)) }} style={styles.link}>
          <Text>{PRESETS[key].title}</Text>
        </Pressable>
      )))}
      <Text accessibilityRole="header" style={[FONT_SIZE.xs, styles.title, { color: c.mu }]}>Thể loại</Text>
      <GenreLinks onClose={onClose} />
    </Sheet>
  )
}

const styles = StyleSheet.create({
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  line: { height: 1, marginVertical: 4 },
  title: { marginTop: 12, marginBottom: 8, paddingHorizontal: 8, fontWeight: 600 },
})
