import Slider from '@react-native-community/slider'
import { useQuery } from '@tanstack/react-query'
import { ApiClientError } from '@truyenoi/api/client'
import { formatDuration } from '@truyenoi/api/format'
import { nextRate, nextTimer, SKIP_SEC, TIMER_LABEL } from '@truyenoi/api/listen'
import type { StoryDetail } from '@truyenoi/api/types'
import { useIsFocused, useNavigation, useRouter } from 'expo-router'
import type { Icon } from 'phosphor-react-native'
import { ArrowClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowClockwise'
import { ArrowCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowCounterClockwise'
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft'
import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle'
import { FlagIcon } from 'phosphor-react-native/src/icons/Flag'
import { ListIcon } from 'phosphor-react-native/src/icons/List'
import { PauseIcon } from 'phosphor-react-native/src/icons/Pause'
import { PlayIcon } from 'phosphor-react-native/src/icons/Play'
import { SkipBackIcon } from 'phosphor-react-native/src/icons/SkipBack'
import { SkipForwardIcon } from 'phosphor-react-native/src/icons/SkipForward'
import { TimerIcon } from 'phosphor-react-native/src/icons/Timer'
import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { openHref } from '@/nav/href'
import { ReadTooFast } from '@/reader/ReadTooFast'
import { ReportSheet } from '@/reader/ReportSheet'
import { Cover } from '@/story/Cover'
import { StoryNotFound } from '@/story/StoryNotFound'
import { useFreshViewer } from '@/story/use-fresh-viewer'
import { useTheme } from '@/theme/ThemeProvider'
import { FONT_SIZE, GUTTER, RADIUS } from '@/theme/tokens'
import { ErrorState } from '@/ui/ErrorState'
import { Skeleton } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'
import { ListenError } from './ListenError'
import { useListen, useNowPlaying, useStart } from './ListenProvider'
import { ListenToc } from './ListenToc'
import { audioQuery, nowPlaying, type NowPlaying } from './now-playing'

/** A story that was loaded this shortly before counts as asked for now. */
const JUST_NOW_MS = 2000

/** Chapter `n` of the address. When the player moves on from it, so does the address, and going back still leaves the screen. */
export function ListenScreen({ story, n }: { story: StoryDetail; n: number }) {
  const now = useNowPlaying()
  const focused = useIsFocused()
  const navigation = useNavigation<{ setParams(params: { n: string }): void }>()
  // The `n` whose chapter was in the player while this screen showed it: then another chapter there is what followed it.
  const [held, setHeld] = useState<number | null>(null)
  const same = now?.slug === story.slug
  if (same && now.n === n && held !== n) setHeld(n)
  const follow = same && now.n !== n && held === n ? now.n : null
  useEffect(() => { if (follow !== null) navigation.setParams({ n: String(follow) }) }, [navigation, follow])

  const open = (to: number) => navigation.setParams({ n: String(to) })
  if (same && (now.n === n || held === n)) return <Playing now={now} onOpen={open} />
  // Below another screen it waits: opening its chapter would end what plays now.
  return focused ? <Opening key={n} story={story} n={n} /> : <Loading slug={story.slug} />
}

/** Gets the chapter and gives it to the player, at the place where this person stopped. It makes no sound by itself. */
function Opening({ story: { slug, title, coverUrl, chapterCount }, n }: { story: StoryDetail; n: number }) {
  const start = useStart()
  const [openedAt, setOpenedAt] = useState(() => Date.now() - JUST_NOW_MS)
  // From a wrong place it would go on and save that over the right one.
  const place = useFreshViewer(slug, true, openedAt, true)
  const { data: audio, error, isFetching, refetch } = useQuery(audioQuery(slug, n))
  useEffect(() => {
    if (!audio || !place?.known) return
    const { listenChapter, listenPositionSec } = place.viewer ?? {}
    start(nowPlaying({ slug, storyTitle: title, coverUrl, total: chapterCount }, audio), listenChapter === n ? listenPositionSec ?? 0 : 0)
  }, [audio, place, start, slug, title, coverUrl, chapterCount, n])

  const lost = place?.known === false
  if (error ? isFetching : !lost) return <Loading slug={slug} />
  const status = error instanceof ApiClientError ? error.status : 0
  return (
    <>
      <Header slug={slug} />
      {/* No such chapter, or one without audio. */}
      {status === 404 ? <StoryNotFound slug={slug} /> : status === 429 ? <ReadTooFast slug={slug} /> : <View style={styles.failed}><ErrorState onRetry={() => { if (error) void refetch(); if (lost) setOpenedAt(Date.now()) }} /></View>}
    </>
  )
}

function Header({ slug, children }: { slug: string; children?: ReactNode }) {
  const { c } = useTheme()
  const { top } = useSafeAreaInsets()
  const router = useRouter()
  return (
    <View style={[styles.header, { paddingTop: top }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => (router.canGoBack() ? router.back() : openHref(`/truyen/${slug}`, 'replace'))} style={styles.icon}>
        <CaretLeftIcon size={20} color={c.fg} />
      </Pressable>
      <Text style={[FONT_SIZE.sm, styles.heading]}>Đang nghe</Text>
      <View style={styles.icon}>{children}</View>
    </View>
  )
}

function Loading({ slug }: { slug: string }) {
  return (
    <>
      <Header slug={slug} />
      <View accessible accessibilityLabel="Đang tải" style={styles.page}>
        <Skeleton style={[styles.cover, styles.coverLoading]} />
        <Skeleton style={{ height: 24, width: '60%', marginTop: 12 }} />
        <Skeleton style={{ height: 16, width: '40%' }} />
      </View>
    </>
  )
}

function Playing({ now: { slug, storyTitle, coverUrl, total, n, chapterTitle, audio: { narrator } }, onOpen }: { now: NowPlaying; onOpen: (n: number) => void }) {
  const { c } = useTheme()
  const { bottom } = useSafeAreaInsets()
  const [toc, setToc] = useState(false)
  // Its chapter stays the one it was opened for: the player can go on while someone writes.
  const [report, setReport] = useState({ id: 0, n, open: false })
  return (
    <>
      <Header slug={slug}>
        <Pressable accessibilityRole="button" accessibilityLabel="Danh sách chương" onPress={() => setToc(true)} style={styles.icon}><ListIcon size={20} color={c.fg} /></Pressable>
      </Header>
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: 24 + bottom }]}>
        <Cover src={coverUrl} radius={RADIUS['2xl']} style={styles.cover} />
        <Text accessibilityRole="header" style={[FONT_SIZE.lg, styles.title]}>{storyTitle}</Text>
        <Text style={[FONT_SIZE.sm, styles.centered]}>Chương {n}: {chapterTitle}</Text>
        <Text style={[FONT_SIZE.xs, styles.centered, { color: c.mu }]}>Giọng đọc: {narrator}</Text>
        <Controls onOpen={onOpen} />
        <View style={styles.pills}>
          <SpeedAndTimer />
          <Pill icon={ChatCircleIcon} label="Bình luận" role="link" onPress={() => openHref(`/truyen/${slug}/binh-luan?chapter=${n}`)} />
          <Pill icon={FlagIcon} label="Báo lỗi chương" onPress={() => setReport(({ id }) => ({ id: id + 1, n, open: true }))} />
        </View>
      </ScrollView>
      <ListenToc slug={slug} current={n} total={total} open={toc} onPick={onOpen} onClose={() => setToc(false)} />
      <ReportSheet key={report.id} slug={slug} n={report.n} open={report.open} onClose={() => setReport((last) => ({ ...last, open: false }))} />
    </>
  )
}

/** What changes with the time. */
function Controls({ onOpen }: { onOpen: (n: number) => void }) {
  const { c, shadow } = useTheme()
  const reduced = useReducedMotion()
  const { now, playing, timeSec, buffering, error, toggle, seekBy, seekTo, retry } = useListen()
  // While a finger is on the slider the thumb stays under it, and the sound goes on where it was.
  const [held, setHeld] = useState<number | null>(null)
  if (!now) return null
  const { prevN, nextN, audio: { durationSec } } = now
  const at = Math.min(held ?? timeSec, durationSec)
  return (
    <>
      <View accessibilityLiveRegion="polite">{buffering && <Text style={[FONT_SIZE.body, { color: c.mu }]}>Đang tải…</Text>}</View>
      {error && <ListenError error={error} onRetry={retry} size="body" />}
      <View style={styles.seek}>
        <Slider
          accessibilityLabel="Tua audio" minimumValue={0} maximumValue={durationSec} step={1} value={at} minimumTrackTintColor={c.ac} maximumTrackTintColor={c.bd} thumbTintColor={c.ac}
          onSlidingStart={setHeld}
          // VoiceOver changes the value without a finger.
          onValueChange={(to) => (held === null ? seekTo(to) : setHeld(to))}
          onSlidingComplete={(to) => { setHeld(null); seekTo(to) }}
          style={styles.slider}
        />
        <View style={styles.times}>
          <Text style={[FONT_SIZE.xs, { color: c.mu }]}>{formatDuration(at)}</Text>
          <Text style={[FONT_SIZE.xs, { color: c.mu }]}>{formatDuration(durationSec)}</Text>
        </View>
      </View>
      <View style={styles.controls}>
        <Control icon={SkipBackIcon} size={22} label="Chương trước" onPress={prevN === null ? undefined : () => onOpen(prevN)} />
        <Control icon={ArrowCounterClockwiseIcon} size={28} label={`Lùi ${SKIP_SEC} giây`} onPress={() => seekBy(-SKIP_SEC)} />
        <Pressable
          accessibilityRole="button" accessibilityLabel={playing ? 'Tạm dừng' : 'Phát'} onPress={toggle}
          style={({ pressed }) => [styles.play, { backgroundColor: c.acb, ...shadow('btn') }, pressed && !reduced && styles.pressed]}
        >
          {playing ? <PauseIcon size={28} weight="fill" color={c['primary-foreground']} /> : <PlayIcon size={28} weight="fill" color={c['primary-foreground']} />}
        </Pressable>
        <Control icon={ArrowClockwiseIcon} size={28} label={`Tới ${SKIP_SEC} giây`} onPress={() => seekBy(SKIP_SEC)} />
        <Control icon={SkipForwardIcon} size={22} label="Chương sau" onPress={nextN === null ? undefined : () => onOpen(nextN)} />
      </View>
    </>
  )
}

function Control({ icon: IconCmp, size, label, onPress }: { icon: Icon; size: number; label: string; onPress?: () => void }) {
  const { c } = useTheme()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !onPress }} disabled={!onPress} onPress={onPress} style={[styles.control, !onPress && styles.off]}>
      <IconCmp size={size} color={c.fg} />
    </Pressable>
  )
}

function SpeedAndTimer() {
  const { rate, timer, setRate, setTimer } = useListen()
  return (
    <>
      <Pill label={`Tốc độ ${rate}x`} onPress={() => setRate(nextRate(rate))} />
      <Pill icon={TimerIcon} label={`Hẹn giờ: ${TIMER_LABEL[timer]}`} onPress={() => setTimer(nextTimer(timer))} />
    </>
  )
}

function Pill({ icon: IconCmp, label, role = 'button', onPress }: { icon?: Icon; label: string; role?: 'button' | 'link'; onPress: () => void }) {
  const { c, shadow } = useTheme()
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={label} onPress={onPress} style={[styles.pill, { backgroundColor: c.sf, borderColor: c.line, ...shadow(1) }]}>
      {IconCmp && <IconCmp size={14} color={c.mu} />}
      <Text style={[FONT_SIZE.body, styles.pillText, { color: c.mu }]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  failed: { flex: 1, justifyContent: 'center', padding: GUTTER },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  heading: { flex: 1, fontWeight: 600, textAlign: 'center' },
  page: { alignItems: 'center', gap: 8, paddingHorizontal: 24 },
  cover: { width: 192, marginTop: 16 },
  coverLoading: { height: 256, borderRadius: RADIUS['2xl'] },
  title: { marginTop: 12, fontWeight: 800, letterSpacing: -0.45, textAlign: 'center' },
  centered: { textAlign: 'center' },
  seek: { alignSelf: 'stretch', marginTop: 16 },
  slider: { height: 44 },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  control: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  off: { opacity: 0.4 },
  play: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 32 },
  pressed: { transform: [{ scale: 0.97 }] },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8 },
  pill: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderWidth: 1, borderRadius: 22 },
  pillText: { fontWeight: 600 },
})
