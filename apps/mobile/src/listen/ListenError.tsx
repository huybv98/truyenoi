import { LISTEN_ERROR } from '@truyenoi/api/listen'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'
import type { ListenState } from './player'

/** Why there is no sound, on both players. */
export function ListenError({ error, onRetry, size }: { error: NonNullable<ListenState['error']>; onRetry: () => void; size: 'xs' | 'body' }) {
  const { c } = useTheme()
  return (
    <View style={styles.row}>
      <Text accessibilityLiveRegion="assertive" style={[FONT_SIZE[size], styles.text, { color: c.destructive }]}>{LISTEN_ERROR[error]}</Text>
      <Button variant="outline" size="sm" onPress={onRetry}>Thử lại</Button>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  text: { flexShrink: 1 },
})
