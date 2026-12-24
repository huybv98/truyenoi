import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Logo } from '@/ui/Logo'
import { Text } from '@/ui/Text'

/** Shared frame of the three sign-in screens. With the keyboard open it scrolls, so every field and button stays in reach. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { c, shadow } = useTheme()
  const { top, bottom } = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingTop: 36 + top, paddingBottom: 36 + bottom }]}>
        <View style={[styles.card, { backgroundColor: c.sf, borderColor: c.line, ...shadow(3) }]}>
          <Logo />
          <Text accessibilityRole="header" style={[FONT_SIZE.xl, styles.title]}>{title}</Text>
          <Text style={[styles.subtitle, { color: c.mu }]}>{subtitle}</Text>
          <View style={styles.form}>{children}</View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/** A link on a line of its own height, so the whole line can be tapped. */
export function TextLink({ children, bold, onPress }: { children: string; bold?: boolean; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={styles.link}>
      <Text style={[FONT_SIZE.sm, { color: c.ac }, bold && styles.bold]}>{children}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: GUTTER },
  card: { width: '100%', maxWidth: 420, alignSelf: 'center', padding: 24, borderWidth: 1, borderRadius: RADIUS['3xl'] },
  title: { marginTop: 16, fontWeight: 800, letterSpacing: -0.5 },
  subtitle: { marginTop: 4 },
  form: { marginTop: 20 },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  bold: { fontWeight: 600 },
})
