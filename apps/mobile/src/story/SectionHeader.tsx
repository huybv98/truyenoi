import { Pressable, StyleSheet, View } from 'react-native'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER } from '@/theme/tokens'
import { Text } from '@/ui/Text'

/** Brings its own side space, as `Rail` does: both go into a container without any. */
export function SectionHeader({ title, href }: { title: string; href?: string }) {
  const { c } = useTheme()
  return (
    <View style={styles.row}>
      <Text accessibilityRole="header" style={[FONT_SIZE.lg, styles.title]}>{title}</Text>
      {href && (
        <Pressable accessibilityRole="link" onPress={() => openHref(href)} style={styles.link}>
          <Text style={[FONT_SIZE.body, styles.linkText, { color: c.ac }]}>Xem tất cả</Text>
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 24, paddingBottom: 12, paddingHorizontal: GUTTER },
  title: { flexShrink: 1, fontWeight: 800, letterSpacing: -0.45 },
  // 44 high without making the row higher; 2 lower than the middle, so both texts stand on one line.
  link: { minHeight: 44, justifyContent: 'center', marginVertical: -12, paddingTop: 2, paddingLeft: 12 },
  linkText: { fontWeight: 600 },
})
