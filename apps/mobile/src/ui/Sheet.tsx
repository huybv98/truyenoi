import { XIcon } from 'phosphor-react-native/src/icons/X'
import { useEffect, type ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { useTheme } from '@/theme/ThemeProvider'
import { GUTTER, RADIUS, SCRIM } from '@/theme/tokens'
import { Button } from './Button'
import { Text } from './Text'
import { ToastHost } from './Toast'
import { useReducedMotion } from './use-reduced-motion'

type Props = {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  /** Stays in sight below the content while that scrolls. */
  footer?: ReactNode
  /** The content scrolls itself, as a FlashList does: the sheet takes its full height and puts no ScrollView around it. */
  list?: boolean
}

/** Bottom sheet: closes with Back, a tap outside, the X button, or by dragging its header down. */
export function Sheet({ open, ...panel }: Props) {
  const reduced = useReducedMotion()
  return (
    <Modal visible={open} transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={panel.onClose}>
      <GestureHandlerRootView style={styles.fill}>
        <Panel {...panel} />
        {/* iOS keeps the content until the window has faded; by then the toasts are back on the screen below. */}
        {open && <ToastHost />}
      </GestureHandlerRootView>
    </Modal>
  )
}

function Panel({ title, onClose, children, footer, list }: Omit<Props, 'open'>) {
  const { c, shadow } = useTheme()
  const { top, bottom } = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const maxHeight = height * 0.85

  // Rises its last 40px while the window fades in, as on the web. withTiming jumps to the end under reduced motion.
  const y = useSharedValue(40)
  useEffect(() => y.set(withTiming(0, { duration: 200 })), [y])
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }))

  const drag = usePanGesture({
    testID: 'sheet-drag',
    onUpdate: (e) => { y.set(Math.max(0, e.translationY)) },
    onDeactivate: (e) => {
      // Canceled: the phone took the touch away, for its own gesture or a call. The person has not let go.
      const close = !e.canceled && (e.translationY > 80 || (e.translationY > 0 && e.velocityY > 600))
      if (close) scheduleOnRN(onClose)
      // The owner may refuse to close (unsent text): come back when the sheet is still here after the fade.
      y.set(withDelay(close ? 400 : 0, withTiming(0, { duration: 200 })))
    },
  })

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, styles.bottom, { paddingTop: top }]}>
      <Pressable testID="sheet-backdrop" aria-hidden onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} />
      <Animated.View
        role="dialog"
        accessibilityLabel={title}
        accessibilityViewIsModal
        style={[styles.panel, { maxHeight, ...(list && { height: maxHeight }), backgroundColor: c.sf, borderColor: c.line, ...shadow(3) }, moved]}
      >
        <GestureDetector gesture={drag}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <Button variant="ghost" size="icon" icon={XIcon} accessibilityLabel="Đóng" onPress={onClose} />
          </View>
        </GestureDetector>
        {list ? <View style={styles.fill}>{children}</View> : (
          <ScrollView testID="sheet-scroll" keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: GUTTER + (footer ? 0 : bottom) }}>
            {children}
          </ScrollView>
        )}
        {footer && <View style={[styles.footer, { paddingBottom: 8 + bottom }]}>{footer}</View>}
      </Animated.View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bottom: { justifyContent: 'flex-end' },
  panel: { flexShrink: 1, borderTopWidth: 1, borderTopLeftRadius: RADIUS['3xl'], borderTopRightRadius: RADIUS['3xl'] },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: GUTTER, paddingRight: 12, paddingTop: 12, paddingBottom: 8 },
  title: { flex: 1, fontWeight: 700 },
  // The content gives way first, then the footer, which may hold a field of its own.
  scroll: { flexGrow: 0, flexShrink: 1000 },
  footer: { flexShrink: 1, paddingTop: 8, paddingHorizontal: GUTTER },
})
