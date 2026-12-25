import { CHAIN_TEXT, COMIC_AHEAD, READ_TOO_FAST, pageLabel } from '@truyenoi/api/reader'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { FLOAT, usePlayerTop } from '@/listen/room'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, HINT, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { useScreenReader } from '@/ui/use-screen-reader'
import type { ComicChapter, ComicSpot } from './ComicScroll'
import { ZoomPage } from './ZoomPage'
import { pageStep } from './comic-place'
import type { ChainStatus } from './use-chain'

/**
 * A comic page by page, page `at` now. `onTurn` gets the page to go to, also of another chapter of the chain; `onBefore` a
 * chapter that is not in it, to open on its last page. `eager`: the next pictures and the next chapter are loaded ahead.
 */
export function ComicPager({ chapters, status, loadNext, at, eager, rtl, bg, fg, onTurn, onBefore, onMenu }: {
  chapters: ComicChapter[]; status: ChainStatus; loadNext: () => void; at: ComicSpot; eager: boolean; rtl: boolean; bg: string; fg: string
  onTurn: (n: number, index: number) => void; onBefore: (n: number) => void; onMenu: () => void
}) {
  const { c } = useTheme()
  const spoken = useScreenReader()
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const place = chapters.findIndex(({ n }) => n === at.n)
  const { n, pages, prevN } = chapters[place]
  const next = chapters.at(place + 1)

  // The way of the last turn, whoever asked for it; 0 until then.
  const [turned, setTurned] = useState<{ at: ComicSpot; step: -1 | 0 | 1 }>({ at, step: 0 })
  if (turned.at !== at) setTurned({ at, step: at.n > turned.at.n || (at.n === turned.at.n && at.index > turned.at.index) ? 1 : -1 })
  const from = turned.step === 0 ? 0 : (turned.step === 1) !== rtl ? 1 : -1

  // On this page someone asked for the chapter that is not there yet.
  const [waiting, setWaiting] = useState<ComicSpot | null>(null)
  const waits = waiting === at
  useEffect(() => { if (waits && next) onTurn(next.n, 0) }, [waits, next, onTurn])

  const turn = (step: 1 | -1) => {
    const to = pageStep(at.index + 1, pages.length, step)
    if (typeof to === 'number') onTurn(n, to - 1)
    else if (to === 'next') {
      if (next) return onTurn(next.n, 0)
      setWaiting(at)
      if (status !== 'end') loadNext()
    } else if (prevN !== null) {
      const before = chapters.find((chapter) => chapter.n === prevN)
      if (before) onTurn(prevN, Math.max(0, before.pages.length - 1))
      else onBefore(prevN)
    }
  }

  // Not again by itself when it failed: every load may count as a read.
  const ahead = eager && !next && status === 'more' && at.index >= pages.length - COMIC_AHEAD.lastPages
  useEffect(() => { if (ahead) loadNext() }, [ahead, loadNext])

  const playerTop = usePlayerTop()
  const failed = status === 'failed' || status === 'too-fast'
  const said = status === 'end' ? CHAIN_TEXT.end : status === 'failed' ? CHAIN_TEXT.failed : status === 'too-fast' ? READ_TOO_FAST : CHAIN_TEXT.loading
  const button = (label: string, step: 1 | -1) => (
    <Pressable accessibilityRole="button" onPress={() => turn(step)} style={[styles.turn, { backgroundColor: bg, borderColor: `${fg}4d` }, (step === 1) !== rtl ? styles.right : styles.left]}>
      <Text style={[FONT_SIZE.sm, { color: fg }]}>{label}</Text>
    </Pressable>
  )
  return (
    <GestureHandlerRootView testID="comic-pager" onLayout={({ nativeEvent: { layout } }) => setSize({ w: layout.width, h: layout.height })} style={styles.pager}>
      {size && pages.slice(at.index, at.index + 1 + (eager ? COMIC_AHEAD.pages : 0)).map((page, k) => (
        <ZoomPage
          key={`${n}/${at.index + k}`} page={page} label={pageLabel(n, at.index + k + 1)} size={size} active={k === 0} from={from} rtl={rtl} bg={bg} fg={fg}
          onStep={(step) => (step === 0 ? onMenu() : turn(step))}
          // They look at this page now: the next chapter must not take it away when it comes.
          onZoom={() => setWaiting(null)}
        />
      ))}
      {/* A screen reader keeps the touches for itself. */}
      {spoken && <>{button('Trang trước', -1)}{button('Trang sau', 1)}</>}
      {waits && !next && (
        <View pointerEvents="box-none" style={[styles.end, { bottom: playerTop === null ? 96 : playerTop + FLOAT }]}>
          <View style={styles.pill}>
            <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.xs, styles.said, { color: c['primary-foreground'] }]}>{said}</Text>
            {failed && (
              <Pressable accessibilityRole="button" onPress={loadNext} style={styles.retry}>
                <Text style={[FONT_SIZE.xs, styles.retryText, { color: c['primary-foreground'] }]}>Thử lại</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  pager: { flex: 1, overflow: 'hidden' },
  turn: { position: 'absolute', top: '50%', minHeight: 44, marginTop: -22, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1, borderRadius: 22 },
  left: { left: 8 },
  right: { right: 8 },
  end: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: GUTTER },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS['2xl'], backgroundColor: HINT },
  said: { flexShrink: 1 },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  retryText: { textDecorationLine: 'underline' },
})
