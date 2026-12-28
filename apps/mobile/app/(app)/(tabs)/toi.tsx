import { ROLE_LABEL } from '@truyenoi/api/account'
import Constants from 'expo-constants'
import { useRef } from 'react'
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native'
import { useSession } from '@/api/session'
import { AccountLinks } from '@/me/AccountLinks'
import { NotifySettings } from '@/me/NotifySettings'
import { ThemePanel } from '@/me/ThemePanel'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER } from '@/theme/tokens'
import { Avatar } from '@/ui/Avatar'
import { Text, useRowLines } from '@/ui/Text'
import { useTopOnTabPress } from '@/ui/use-reduced-motion'

export default function MeScreen() {
  const { c } = useTheme()
  const { me } = useSession()
  const lines = useRowLines()
  const page = useRef<ScrollViewInstance>(null)
  useTopOnTabPress((animated) => page.current?.scrollTo({ y: 0, animated }))
  if (!me) return null
  return (
    <ScrollView ref={page} contentContainerStyle={styles.page}>
      <View style={styles.who}>
        {me.avatarUrl ? <Avatar name={me.name} url={me.avatarUrl} size={56} /> : (
          <View aria-hidden style={[styles.initial, { backgroundColor: c.acs }]}>
            <Text allowFontScaling={false} style={[FONT_SIZE.xl, styles.bold, { color: c.ac }]}>{me.name.charAt(0).toUpperCase()}</Text>
          </View>
        )}
        <View style={styles.lines}>
          <Text accessibilityRole="header" numberOfLines={lines} style={[FONT_SIZE.lg, styles.bold]}>{me.name}</Text>
          <Text numberOfLines={lines} style={[FONT_SIZE.sm, { color: c.mu }]}>{me.email}</Text>
          <Text style={[FONT_SIZE.xs, styles.role, { color: c.ac }]}>{ROLE_LABEL[me.role]}</Text>
        </View>
      </View>
      <ThemePanel />
      <AccountLinks role={me.role} />
      <NotifySettings email={me.email} />
      <Text style={[FONT_SIZE.xs, styles.version, { color: c.mu }]}>Phiên bản {Constants.expoConfig?.version}</Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingHorizontal: GUTTER, paddingBottom: 32 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 20 },
  initial: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 28 },
  lines: { flex: 1 },
  bold: { fontWeight: 700 },
  role: { marginTop: 2 },
  version: { textAlign: 'center' },
})
