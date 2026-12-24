import { initials } from '@truyenoi/api/format'
import { Image } from 'expo-image'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from './Text'

/** The user's picture, else their initials. Decorative: the name is always shown beside it. */
export function Avatar({ name, url, size }: { name: string; url: string | null; size: number }) {
  const { c } = useTheme()
  const circle = { width: size, height: size, borderRadius: size / 2, backgroundColor: c.sf2 }
  if (url) return <Image aria-hidden source={url} contentFit="cover" style={circle} />
  return (
    <View aria-hidden style={[styles.box, circle]}>
      <Text allowFontScaling={false} style={{ color: c.mu, fontSize: Math.max(11, Math.round(size * 0.35)), fontWeight: 700 }}>{initials(name)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } })
