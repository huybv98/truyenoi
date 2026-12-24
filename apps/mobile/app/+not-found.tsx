import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { useSession } from '@/api/session'
import { openHref } from '@/nav/href'
import { GUTTER } from '@/theme/tokens'
import { NotFoundCard } from '@/ui/NotFoundCard'

/** Any address the app does not know. Guests see it too, so it says nothing about the addresses that exist. */
export default function NotFound() {
  const { status } = useSession()
  // The router ignores a guest's way to the home screen: it is behind the guard.
  return <View style={styles.page}><NotFoundCard onHome={() => (status === 'in' ? openHref('/') : router.replace('/dang-nhap'))} /></View>
}

const styles = StyleSheet.create({ page: { flex: 1, justifyContent: 'center', paddingHorizontal: GUTTER, paddingVertical: 32 } })
