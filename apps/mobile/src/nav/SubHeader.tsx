import { useRouter } from 'expo-router'
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft'
import { Pressable, StyleSheet } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from '@/ui/Text'
import { HeaderBar } from './HeaderBar'
import { openHref } from './href'

/** Header of every other screen: "‹ title" goes back, or home when the screen was opened by a link from outside. */
export function SubHeader({ title }: { title: string }) {
  const { c } = useTheme()
  const router = useRouter()
  return (
    <HeaderBar>
      <Pressable accessibilityRole="link" accessibilityHint="Quay lại" onPress={() => (router.canGoBack() ? router.back() : openHref('/'))} style={styles.back}>
        <CaretLeftIcon size={20} color={c.fg} />
        <Text numberOfLines={1} style={styles.title}>{title}</Text>
      </Pressable>
    </HeaderBar>
  )
}

const styles = StyleSheet.create({
  back: { flexShrink: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -8, paddingHorizontal: 8 },
  title: { flexShrink: 1, fontWeight: 600 },
})
