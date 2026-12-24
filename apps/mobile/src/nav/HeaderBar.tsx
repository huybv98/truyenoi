import { router } from 'expo-router'
import type { Icon } from 'phosphor-react-native'
import { BellIcon } from 'phosphor-react-native/src/icons/Bell'
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass'
import { MoonIcon } from 'phosphor-react-native/src/icons/Moon'
import { SunIcon } from 'phosphor-react-native/src/icons/Sun'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useUnread } from '@/api/unread'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { openHref } from './href'

/** The bar on top of every screen: `children` on the left; search, light or dark, and the bell on the right. */
export function HeaderBar({ children }: { children: ReactNode }) {
  const { c, dark, setPref } = useTheme()
  const { top } = useSafeAreaInsets()
  const unread = useUnread()
  return (
    <View style={[styles.bar, { paddingTop: 6 + top, backgroundColor: c.sf, borderColor: c.bd }]}>
      <View style={styles.left}>{children}</View>
      <View style={styles.actions}>
        {/* Not openHref: the web has no such address. `navigate` opens it once, however often it is tapped. */}
        <Action icon={MagnifyingGlassIcon} label="Tìm kiếm" onPress={() => router.navigate('/tim-kiem')} />
        <Action icon={dark ? SunIcon : MoonIcon} label="Đổi sáng / tối" selected={dark} onPress={() => setPref(dark ? 'light' : 'dark')} />
        <Action icon={BellIcon} label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'} onPress={() => openHref('/thong-bao')}>
          {unread > 0 && (
            <View aria-hidden style={[styles.badge, { backgroundColor: c.acb }]}>
              <Text style={[FONT_SIZE['2xs'], styles.count, { color: c['primary-foreground'] }]}>{unread > 9 ? '9+' : unread}</Text>
            </View>
          )}
        </Action>
      </View>
    </View>
  )
}

function Action({ icon: IconCmp, label, selected, onPress, children }: { icon: Icon; label: string; selected?: boolean; onPress: () => void; children?: ReactNode }) {
  const { c } = useTheme()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={styles.action}>
      <IconCmp size={22} color={c.fg} />
      {children}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 6, paddingHorizontal: GUTTER, borderBottomWidth: 1 },
  left: { flex: 1, flexDirection: 'row' },
  actions: { flexDirection: 'row', gap: 2 },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.lg },
  badge: { position: 'absolute', top: 4, right: 4, minWidth: 16, alignItems: 'center', paddingHorizontal: 4, borderRadius: 999 },
  count: { fontWeight: 700 },
})
