import { DOUBLE_TAP_HINT } from '@truyenoi/api/reader'
import { useIsFocused, useRouter } from 'expo-router'
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft'
import { SlidersHorizontalIcon } from 'phosphor-react-native/src/icons/SlidersHorizontal'
import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, StatusBar, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { kv } from '@/api/storage'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, HINT, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { useScreenReader } from '@/ui/use-screen-reader'

export interface ReaderTool { key: string; label: string; icon: ReactNode; onPress: () => void }

// It belongs to the phone, like the gesture: signing out keeps it.
const HINT_KEY = 'truyen-reader-hint'
const EDGE = 16

/**
 * What lies over the page of every reader: its name and the way back on top, the tools below, both hidden until `open`. In
 * the colours of the page, 6 digits each, so that they never glare over a dark one. The parent is as large as the screen.
 */
export function ReaderBar({ slug, title, progress, tools, bg, fg, open, onToggle }: {
  slug: string; title: string; progress: string; tools: ReaderTool[]; bg: string; fg: string; open: boolean; onToggle: () => void
}) {
  const { c, shadow } = useTheme()
  const { top, bottom } = useSafeAreaInsets()
  const router = useRouter()
  const focused = useIsFocused()
  const spoken = useScreenReader()
  const [seen, setSeen] = useState(() => kv.get(HINT_KEY) === '1')
  if (open && !seen) setSeen(true)
  useEffect(() => { if (open) kv.set(HINT_KEY, '1') }, [open])

  // withTiming jumps to the end under reduced motion.
  const shown = useSharedValue(open ? 1 : 0)
  useEffect(() => shown.set(withTiming(open ? 1 : 0, { duration: 200 })), [shown, open])
  const above = useAnimatedStyle(() => ({ transform: [{ translateY: `${(shown.get() - 1) * 100}%` }] }))
  const below = useAnimatedStyle(() => ({ transform: [{ translateY: `${(1 - shown.get()) * 100}%` }, { translateY: (1 - shown.get()) * (2 * EDGE + bottom) }] }))
  const hidden = { 'aria-hidden': !open, pointerEvents: open ? 'auto' : 'none' } as const

  return (
    <>
      {/* Another screen on top of the reader has the colours of the theme again. */}
      {focused && <StatusBar barStyle={isDark(bg) ? 'light-content' : 'dark-content'} />}
      <Animated.View {...hidden} style={[styles.header, { paddingTop: top, backgroundColor: bg }, spoken && styles.besideToggle, above]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => (router.canGoBack() ? router.back() : openHref(`/truyen/${slug}`, 'replace'))} style={styles.icon}>
          <CaretLeftIcon size={20} color={fg} />
        </Pressable>
        <Text numberOfLines={1} style={[FONT_SIZE.sm, styles.title, { color: fg }]}>{title}</Text>
      </Animated.View>
      {/* A screen reader takes the double tap for itself. */}
      {spoken && (
        <Pressable accessibilityRole="button" accessibilityLabel={open ? 'Ẩn công cụ' : 'Hiện công cụ'} onPress={onToggle} style={[styles.icon, styles.toggle, { top, backgroundColor: bg }]}>
          <SlidersHorizontalIcon size={20} color={fg} />
        </Pressable>
      )}
      <Animated.View {...hidden} style={[styles.tools, { bottom: EDGE + bottom, backgroundColor: bg, borderColor: `${fg}26`, ...shadow(3) }, below]}>
        <Text style={[FONT_SIZE.xs, styles.progress, { color: fg }]}>{progress}</Text>
        <View style={styles.row}>
          {tools.map(({ key, label, icon, onPress }) => (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.tool}>
              <View style={styles.toolIcon}>{icon}</View>
              <Text style={[FONT_SIZE['2xs'], styles.label, { color: fg }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </Animated.View>
      {!seen && !open && !spoken && (
        <View aria-hidden pointerEvents="none" style={[styles.hint, { bottom: 24 + bottom }]}>
          <View style={styles.pill}><Text style={[FONT_SIZE.xs, { color: c['primary-foreground'] }]}>{DOUBLE_TAP_HINT}</Text></View>
        </View>
      )}
    </>
  )
}

/** The backgrounds to choose from are clearly light or clearly dark. */
const isDark = (colour: string): boolean => parseInt(colour.slice(1, 3), 16) < 128

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  besideToggle: { paddingRight: 56 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  title: { flex: 1, fontWeight: 600 },
  toggle: { position: 'absolute', right: 8 },
  tools: { position: 'absolute', left: EDGE, right: EDGE, borderWidth: 1, borderRadius: RADIUS['2xl'] },
  progress: { marginTop: 8, paddingHorizontal: 16, textAlign: 'center', opacity: 0.7 },
  row: { flexDirection: 'row', paddingHorizontal: 4, paddingBottom: 4 },
  tool: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2, paddingVertical: 4, borderRadius: RADIUS.xl },
  toolIcon: { height: 20, justifyContent: 'center' },
  label: { textAlign: 'center' },
  hint: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: HINT },
})
