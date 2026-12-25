import { SKIP_SEC } from '@truyenoi/api/listen'
import { ArrowCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowCounterClockwise'
import { PauseIcon } from 'phosphor-react-native/src/icons/Pause'
import { PlayIcon } from 'phosphor-react-native/src/icons/Play'
import { XIcon } from 'phosphor-react-native/src/icons/X'
import { useEffect, useState } from 'react'
import { Keyboard, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { openHref } from '@/nav/href'
import { Cover } from '@/story/Cover'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { useListen, useNowPlaying } from './ListenProvider'
import { ListenError } from './ListenError'
import type { NowPlaying } from './now-playing'
import { FLOAT, useOpenBar } from './room'

/** The player on every screen but the listen screen, and in a reader only while its tools are open. */
export function MiniPlayer() {
  const now = useNowPlaying()
  const { bar } = useOpenBar()
  // Behind the keyboard, a bar that has grown with what is typed could lie under it.
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const all = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))]
    return () => all.forEach((one) => one.remove())
  }, [])
  return now && !bar?.hidden && !typing ? <Panel now={now} /> : null
}

function Panel({ now: { slug, n, storyTitle, coverUrl, chapterTitle, audio: { durationSec } } }: { now: NowPlaying }) {
  const { c, shadow } = useTheme()
  const { bottom } = useSafeAreaInsets()
  const { bar, setHeight } = useOpenBar()
  const { playing, timeSec, buffering, error, toggle, seekBy, close, retry } = useListen()
  const icon = { size: 20, color: c.fg }
  return (
    <View
      accessibilityLabel="Trình phát nhỏ"
      onLayout={({ nativeEvent: { layout } }) => setHeight(layout.height)}
      style={[
        styles.panel, { backgroundColor: c.sf, borderColor: c.bd, ...shadow(3) },
        bar?.gap ? [styles.floating, { bottom: bar.gap + bar.height + FLOAT, paddingBottom: 0 }] : bar ? { bottom: bar.height, paddingBottom: 0 } : { bottom: 0, paddingBottom: bottom },
      ]}
    >
      <View aria-hidden style={[styles.track, { backgroundColor: c.bd }]}>
        <View style={[styles.done, { backgroundColor: c.ac, width: `${durationSec > 0 ? Math.min(100, (timeSec / durationSec) * 100) : 0}%` }]} />
      </View>
      <View style={styles.row}>
        <Pressable accessibilityRole="link" accessibilityLabel="Mở màn nghe" onPress={() => openHref(`/truyen/${slug}/nghe/${n}`)} style={styles.open}>
          <Cover src={coverUrl} radius={RADIUS.sm} style={styles.cover} />
          <View style={styles.names}>
            <Text numberOfLines={1} style={[FONT_SIZE.sm, styles.title]}>{storyTitle}</Text>
            <Text numberOfLines={1} style={[FONT_SIZE.xs, { color: c.mu }]}>Chương {n}: {chapterTitle}</Text>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Lùi ${SKIP_SEC} giây`} onPress={() => seekBy(-SKIP_SEC)} style={styles.button}><ArrowCounterClockwiseIcon {...icon} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Tạm dừng' : 'Phát'} onPress={toggle} style={styles.button}>
          {playing ? <PauseIcon {...icon} size={22} weight="fill" /> : <PlayIcon {...icon} size={22} weight="fill" />}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Đóng trình phát" onPress={close} style={styles.button}><XIcon {...icon} /></Pressable>
      </View>
      {buffering && <Text accessibilityLiveRegion="polite" style={[FONT_SIZE.xs, styles.loading, { color: c.mu }]}>Đang tải…</Text>}
      {error && <View style={styles.error}><ListenError error={error} onRetry={retry} size="xs" /></View>}
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1 },
  floating: { left: 16, right: 16, borderWidth: 1, borderRadius: RADIUS['2xl'], overflow: 'hidden' },
  track: { height: 2 },
  done: { height: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: GUTTER, paddingRight: 8, paddingVertical: 6 },
  open: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cover: { width: 32, boxShadow: 'none' },
  names: { flex: 1 },
  title: { fontWeight: 600 },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  loading: { marginTop: 8, marginBottom: 6, paddingHorizontal: GUTTER },
  error: { paddingHorizontal: GUTTER, paddingBottom: 4 },
})
