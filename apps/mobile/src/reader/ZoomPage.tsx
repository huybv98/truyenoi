import { NO_ZOOM, ZOOM_TAP_MS, ZOOM_TAP_PX, clampPan, dist, lift, mid, pinchTo, swipeStep, tapStep, zoomByTap, type Pt, type Zoom } from '@truyenoi/api/page-gestures'
import { Image } from 'expo-image'
import { useEffect, useState } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { GestureDetector, GestureStateManager, useManualGesture } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { imageUrl } from '@/api/url'
import type { ComicChapter } from './ComicScroll'
import { RetryPage } from './RetryPage'
import { isSized } from './comic-place'

const SLIDE = 32

type Finger = Pt & { id: number }
/** From the first finger down to the last one up. `pinch`: what pinchTo starts from, while two are down. */
interface Held { fingers: Finger[]; start: Pt; multi: boolean; pinch: { d: number; s: number; m: Pt } | null }

/**
 * One page of the page mode, as large as `size` allows and with a zoom of its own. Of the pages that lie over each other
 * only the `active` one is seen and touched; the others are there so that their pictures are ready. `from`: the side it
 * comes in from, 0 for none. `onStep` is told which way to turn, or 0 for a tap in the middle; `onZoom` when a second finger
 * or a double tap begins to zoom.
 */
export function ZoomPage({ page, label, size: { w, h }, active, from, rtl, bg, fg, onStep, onZoom }: {
  page: ComicChapter['pages'][number]; label: string; size: { w: number; h: number }; active: boolean; from: -1 | 0 | 1; rtl: boolean; bg: string; fg: string; onStep: (step: 1 | -1 | 0) => void; onZoom: () => void
}) {
  const [failed, setFailed] = useState(false)
  const zoom = useSharedValue<Zoom>(NO_ZOOM)
  const held = useSharedValue<Held | null>(null)
  // A single tap that waits for a second one. Whatever takes its place, or clears it, makes it count for nothing.
  const tap = useSharedValue<{ t: number; p: Pt } | null>(null)
  // withTiming jumps to the end under reduced motion.
  const entered = useSharedValue(active && from === 0 ? 1 : 0)
  useEffect(() => {
    entered.set(active ? withTiming(1, { duration: 150 }) : 0)
    return () => { tap.set(null); held.set(null); zoom.set(NO_ZOOM) }
  }, [active, entered, tap, held, zoom])

  // The rules are the web's (usePageGestures.ts), but for a tap that something follows before it counts: here it is forgotten
  // when a drag or a second finger follows, and also when the next tap is too far away to make it a double one.
  // It never activates: so the phone's own back gesture can take the touches away, and then nothing here has happened.
  const gesture = useManualGesture({
    testID: label,
    onTouchesDown: ({ changedTouches }) => {
      'worklet'
      const before = held.get()
      const fingers = [...(before?.fingers ?? []), ...changedTouches.map(({ id, x, y }) => ({ id, x, y }))]
      const [a, b] = fingers
      if (b) {
        tap.set(null)
        scheduleOnRN(onZoom)
      }
      held.set({ fingers, start: before?.start ?? { x: a.x, y: a.y }, multi: !!before?.multi || !!b, pinch: b ? { d: dist(a, b), s: zoom.get().s, m: mid(a, b) } : null })
    },
    onTouchesMove: ({ changedTouches }) => {
      'worklet'
      const now = held.get()
      if (!now) return
      const fingers = now.fingers.map((finger) => { const to = changedTouches.find(({ id }) => id === finger.id); return to ? { id: finger.id, x: to.x, y: to.y } : finger })
      const [a, b] = fingers
      const z = zoom.get()
      if (b && now.pinch) zoom.set(pinchTo(z, now.pinch, a, b, w, h))
      else if (!b && z.s > 1) zoom.set(clampPan({ s: z.s, x: z.x + a.x - now.fingers[0].x, y: z.y + a.y - now.fingers[0].y }, w, h))
      if (lift(now.start, a, z.s) !== 'tap') tap.set(null)
      held.set({ ...now, fingers, pinch: b && now.pinch ? { ...now.pinch, m: mid(a, b) } : now.pinch })
    },
    onTouchesUp: ({ changedTouches, handlerTag }) => {
      'worklet'
      const now = held.get()
      const fingers = now?.fingers.filter(({ id }) => !changedTouches.some((up) => up.id === id)) ?? []
      if (now && fingers.length > 0) {
        // The finger that stays moves the page from where it is.
        held.set({ ...now, fingers, pinch: null })
        return
      }
      held.set(null)
      GestureStateManager.fail(handlerTag)
      if (!now || now.multi) return
      const { x, y } = changedTouches[0]
      const p = { x, y }
      const did = lift(now.start, p, zoom.get().s)
      if (did === 'swipe') scheduleOnRN(onStep, swipeStep(x - now.start.x, rtl))
      if (did !== 'tap') return
      const t = Date.now()
      const first = tap.get()
      if (first && t - first.t < ZOOM_TAP_MS && dist(first.p, p) < ZOOM_TAP_PX) {
        tap.set(null)
        zoom.set(zoomByTap(zoom.get(), p, w, h))
        scheduleOnRN(onZoom)
        return
      }
      tap.set({ t, p })
      setTimeout(() => {
        if (tap.get()?.t !== t) return
        tap.set(null)
        scheduleOnRN(onStep, tapStep(x / w, rtl))
      }, ZOOM_TAP_MS)
    },
    onTouchesCancel: () => {
      'worklet'
      held.set(null)
    },
  })

  const slide = useAnimatedStyle(() => ({ opacity: entered.get(), transform: [{ translateX: (1 - entered.get()) * from * SLIDE }] }))
  const zoomed = useAnimatedStyle(() => { const { s, x, y } = zoom.get(); return { transform: [{ translateX: x }, { translateY: y }, { scale: s }] } })
  const fit = isSized(page) ? Math.min(w / page.width, h / page.height) : null

  return (
    <Animated.View aria-hidden={!active} pointerEvents={active ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, slide]}>
      <GestureDetector gesture={gesture}>
        {/* The touches are told from its top left corner, so it must not move with the zoom. */}
        <View collapsable={false} style={styles.stage}>
          <Animated.View testID={`zoom ${label}`} style={[styles.page, zoomed]}>
            {!failed && (
              <Image
                source={imageUrl(page.url)} accessible accessibilityLabel={label} onError={() => setFailed(true)}
                // "contain" would keep no more points of the picture than fit the screen, and a zoom would show it. In a box of
                // its own shape "fill" keeps all of them; Android still shrinks what is too large for it to draw at all.
                contentFit={fit === null ? 'contain' : 'fill'}
                allowDownscaling={Platform.OS !== 'ios'}
                style={fit === null ? { width: w, height: h } : { width: page.width * fit, height: page.height * fit }}
              />
            )}
          </Animated.View>
        </View>
      </GestureDetector>
      {/* Over the stage, not in it: a tap on the button is not a tap on the page. */}
      {failed && (
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.page]}><RetryPage label={label} bg={bg} fg={fg} onPress={() => setFailed(false)} /></View>
      )}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  stage: { flex: 1 },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', transformOrigin: 'top left' },
})
