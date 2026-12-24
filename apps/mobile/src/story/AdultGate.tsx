import { useFocusEffect, useRouter } from 'expo-router'
import { ShieldWarningIcon } from 'phosphor-react-native/src/icons/ShieldWarning'
import { useCallback } from 'react'
import { AppState, StyleSheet, View } from 'react-native'
import { useSession } from '@/api/session'
import { openHref } from '@/nav/href'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'

/**
 * Instead of an 18+ story while the person's "Hiện truyện 18+" is off. The app has no way to switch it on, not even a link:
 * the setting is on the web. It may be switched on there while this is open, so this asks again whenever it comes into view.
 */
export function AdultGate() {
  const router = useRouter()
  const { refresh } = useSession()
  useFocusEffect(useCallback(() => {
    void refresh()
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') void refresh() })
    return () => app.remove()
  }, [refresh]))
  return (
    <View style={styles.page}>
      <EmptyState icon={ShieldWarningIcon} title={'Truyện có nội dung 18+. Bật "Hiện truyện 18+" trong mục Tôi trên trang web để xem.'}>
        <Button variant="outline" onPress={() => (router.canGoBack() ? router.back() : openHref('/'))}>Quay lại</Button>
      </EmptyState>
    </View>
  )
}

const styles = StyleSheet.create({ page: { flex: 1, justifyContent: 'center' } })
