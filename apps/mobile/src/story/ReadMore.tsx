import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from '@/ui/Text'

const LINES = 3

/** Three lines with "… Xem thêm" at the end of the last one, which is there only when the text has more. */
export function ReadMore({ text }: { text: string }) {
  const { c } = useTheme()
  const [open, setOpen] = useState(false)
  const [lines, setLines] = useState(0)
  return (
    <View style={styles.box}>
      <Text numberOfLines={open ? undefined : LINES} style={styles.text}>{text}</Text>
      {/* A cut text does not say how many lines it would have, so a whole one is measured out of sight. */}
      <View aria-hidden pointerEvents="none" style={styles.measure}>
        <Text onTextLayout={(e) => setLines(e.nativeEvent.lines.length)} style={styles.text}>{text}</Text>
      </View>
      {lines > LINES && (open ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.less}>
          <Text style={[styles.link, { color: c.ac }]}>Thu gọn</Text>
        </Pressable>
      ) : (
        // Reaches up over the text, not down over what follows.
        <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.more}>
          <View style={[styles.fade, { backgroundImage: `linear-gradient(90deg, ${c.bg}00, ${c.bg} 40px)` }]}>
            <Text style={[styles.link, { color: c.ac }]}>… Xem thêm</Text>
          </View>
        </Pressable>
      ))}
    </View>
  )
}

const TEXT = { fontSize: 16, lineHeight: 26.4 }
const styles = StyleSheet.create({
  box: { marginTop: 12 },
  text: TEXT,
  measure: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 },
  more: { position: 'absolute', right: 0, bottom: 0, minHeight: 44, justifyContent: 'flex-end' },
  fade: { paddingLeft: 40 },
  less: { alignSelf: 'flex-start', minHeight: 44, minWidth: 44, justifyContent: 'center' },
  link: { ...TEXT, fontWeight: 600 },
})
