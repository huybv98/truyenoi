import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { BookIcon } from 'phosphor-react-native/src/icons/Book'
import { HeadphonesIcon } from 'phosphor-react-native/src/icons/Headphones'
import { HouseIcon } from 'phosphor-react-native/src/icons/House'
import { ImageIcon } from 'phosphor-react-native/src/icons/Image'
import { UserIcon } from 'phosphor-react-native/src/icons/User'
import { Pressable, StyleSheet, View } from 'react-native'
import { useBottomBar } from '@/listen/room'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE } from '@/theme/tokens'
import { Text } from '@/ui/Text'

/** `name` is the file in app/(app)/(tabs). */
export const TABS = [
  { name: 'index', label: 'Trang chủ', Icon: HouseIcon },
  { name: 'truyen-tranh', label: 'Truyện tranh', Icon: ImageIcon },
  { name: 'truyen-audio', label: 'Truyện audio', Icon: HeadphonesIcon },
  { name: 'tu-truyen', label: 'Tủ truyện', Icon: BookIcon },
  { name: 'toi', label: 'Tôi', Icon: UserIcon },
]

export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { c } = useTheme()
  const onLayout = useBottomBar()
  const open = state.routes[state.index].name
  return (
    <View role="tablist" accessibilityLabel="Menu dưới" onLayout={onLayout} style={[styles.bar, { paddingBottom: insets.bottom, backgroundColor: c.sf, borderColor: c.bd }]}>
      {TABS.map(({ name, label, Icon }) => {
        const on = name === open
        const press = () => {
          const { key } = state.routes.find((route) => route.name === name)!
          // Also for the open tab: its screen scrolls to the top on this event.
          emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true })
          if (!on) navigateToTab(key)
        }
        return (
          <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={press} style={styles.tab}>
            <Icon size={22} color={on ? c.ac : c.mu} weight={on ? 'fill' : 'regular'} />
            <Text style={[FONT_SIZE['2xs'], styles.label, { color: on ? c.ac : c.mu }, on && styles.on]}>{label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1 },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { textAlign: 'center' },
  on: { fontWeight: 700 },
})
