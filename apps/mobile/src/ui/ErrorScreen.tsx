import { useQueryClient } from '@tanstack/react-query'
import type { ErrorBoundaryProps } from 'expo-router'
// eslint-disable-next-line @typescript-eslint/no-restricted-imports -- ours needs the theme.
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native'
import { forgetAnswers } from '@/api/queries'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT, FONT_SIZE, GUTTER, RADIUS, TOKENS } from '@/theme/tokens'
import { ErrorState } from './ErrorState'

type Props = Pick<ErrorBoundaryProps, 'retry'>

/** Without a network a story is asked for again and again. Nobody waits that long at a button. */
const LIMIT_MS = 5000

/** In the place of a screen or a layout that cannot be drawn. */
export function ErrorScreen({ retry }: Props) {
  const { c } = useTheme()
  const queries = useQueryClient()
  const again = async () => {
    // Else a value that broke the screen breaks it again.
    await Promise.race([forgetAnswers(queries), new Promise((resolve) => setTimeout(resolve, LIMIT_MS))])
    void retry()
  }
  return <View style={[styles.page, { backgroundColor: c.bg }]}><ErrorState onRetry={again} /></View>
}

/** In the place of the whole app. What failed may be the theme or the session, so it uses neither. */
export function RootError({ retry }: Props) {
  const c = TOKENS[useColorScheme() === 'dark' ? 'dark' : 'light']
  return (
    <View style={[styles.page, styles.root, { backgroundColor: c.bg }]}>
      <Text accessibilityRole="header" style={[styles.text, { color: c.fg }]}>Đã có lỗi xảy ra. Vui lòng thử lại.</Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={[styles.button, { backgroundColor: c.fg }]}>
        <Text style={[styles.text, { color: c.bg }]}>Thử lại</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', padding: GUTTER },
  root: { gap: 16 },
  text: { ...FONT_SIZE.base, fontFamily: FONT.ui, fontWeight: 700, textAlign: 'center' },
  button: { minHeight: 50, justifyContent: 'center', borderRadius: RADIUS.xl },
})
