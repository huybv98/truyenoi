import Slider from '@react-native-community/slider'
import { COMIC_AHEAD, pageProgressText, pageText, progressText, type Place } from '@truyenoi/api/reader'
import { CBG } from '@truyenoi/api/reader-settings'
import type { Chapter, ComicSettings } from '@truyenoi/api/types'
import { Image } from 'expo-image'
import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle'
import { FlagIcon } from 'phosphor-react-native/src/icons/Flag'
import { GearSixIcon } from 'phosphor-react-native/src/icons/GearSix'
import { ListIcon } from 'phosphor-react-native/src/icons/List'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { imageUrl } from '@/api/url'
import { openHref } from '@/nav/href'
import { useTheme } from '@/theme/ThemeProvider'
import { ComicPager } from './ComicPager'
import { ComicScroll, type ComicChapter, type ComicSpot } from './ComicScroll'
import { ComicSettingsSheet } from './ComicSettingsSheet'
import { ReaderBar, type ReaderTool } from './ReaderBar'
import { ReportSheet } from './ReportSheet'
import { TocSheet } from './TocSheet'
import { spotAt } from './comic-place'
import type { ChainStatus } from './use-chain'
import { useDoubleTap } from './use-double-tap'
import { useReadProgress } from './use-read-progress'
import { useReaderSettings } from './use-reader-settings'
import type { SavedPlace } from './use-saved-place'

const GAP = 8

/** Where the person stopped in this chapter. Each mode keeps its own kind of place; the other's is turned into the same page. */
function savedSpot({ n, pages }: ComicChapter, saved: SavedPlace, mode: ComicSettings['mode'], width: number, gap: number): ComicSpot {
  const byPage = saved.page === null ? null : { index: Math.min(Math.max(1, saved.page), Math.max(1, pages.length)) - 1, frac: 0 }
  const byOffset = saved.offset === null ? null : spotAt(pages, width, gap, saved.offset)
  return { n, ...((mode === 'page' ? byPage ?? byOffset : byOffset ?? byPage) ?? { index: 0, frac: 0 }) }
}

/**
 * Reads the comic chapters of a chain, from the first one's `saved` place on: in one list, or page by page. A change of the
 * mode keeps the page. `onOpen` opens a chapter that is not in the chain, if asked on its last page; give this a new `key`
 * for a new chain.
 */
export function ComicReader({ slug, chapters: all, status, loadNext, saved, onOpen }: {
  slug: string; chapters: Chapter[]; status: ChainStatus; loadNext: () => void; saved: SavedPlace; onOpen: (n: number, onLastPage?: boolean) => void
}) {
  const { c } = useTheme()
  const [settings, update] = useReaderSettings('comic')
  const { bg, fg } = CBG[settings.bg]
  const { width } = useWindowDimensions()
  const { top } = useSafeAreaInsets()
  const chapters = useMemo(() => all.flatMap((chapter) => (chapter.kind === 'comic' ? chapter : [])), [all])
  const gap = settings.gap ? GAP : 0
  const eager = settings.quality === 'auto'

  // Page mode: the page that is open. Scrolling: where the list opened, and `exact` where it is now. The list opens anew for a
  // jump and for a change of the mode (`id` is its key). `resumed`: at a place that is this person's already.
  const [view, setView] = useState(() => ({
    id: 0, mode: settings.mode, at: savedSpot(chapters[0], saved, settings.mode, width, gap), resumed: saved.offset !== null || saved.page !== null || !saved.known,
  }))
  const exact = useRef(view.at)
  const paged = view.mode === 'page'

  // What is saved. null as long as there may be a place that the server could not tell: only reading on replaces it. When
  // scrolling also until the list is where it should open.
  const [place, setPlace] = useState<{ n: number; at: Place } | null>(() => (paged && saved.known ? { n: view.at.n, at: { page: view.at.index + 1 } } : null))
  const chapter = chapters.find(({ n }) => n === (paged ? view.at.n : place?.n ?? view.at.n)) ?? chapters[0]
  const count = chapter.pages.length
  const total = chapter.story.chapterCount
  const report = useReadProgress(slug, chapter.n)
  useEffect(() => { if (place) report(place.at) }, [report, place])

  const onSpot = (at: ComicSpot, offset: number) => {
    exact.current = at
    setPlace((now) => {
      if (now?.n === at.n && now.at.offset === offset) return now
      return !now && !saved.known && at.n === chapters[0].n && offset === 0 ? now : { n: at.n, at: { offset } }
    })
  }
  const turnTo = (n: number, index: number) => {
    if (n === view.at.n && index === view.at.index) return
    setView((now) => ({ ...now, at: { n, index, frac: 0 } }))
    setPlace({ n, at: { page: index + 1 } })
    AccessibilityInfo.announceForAccessibility(pageText(index + 1, chapters.find((one) => one.n === n)?.pages.length ?? count))
  }

  // Here and not where the sheet changes it: the account's copy can change the mode, too.
  useEffect(() => {
    if (view.mode === settings.mode) return
    const at = view.mode === 'page' ? view.at : exact.current
    exact.current = at
    setView({ id: view.id + 1, mode: settings.mode, at, resumed: true })
    // There may be no place yet: the list had not opened. A place that the server could not tell stays as it is.
    if (settings.mode === 'page') setPlace((now) => (now || saved.known ? { n: at.n, at: { page: at.index + 1 } } : null))
  }, [view, settings.mode, saved.known])

  // A chapter that was loaded ahead brings its first pictures with it.
  const next = chapters.length > 1 ? chapters[chapters.length - 1] : null
  useEffect(() => {
    if (eager && next) void Image.prefetch(next.pages.slice(0, COMIC_AHEAD.nextPages).map(({ url }) => imageUrl(url)), 'disk')
  }, [eager, next])

  const [open, setOpen] = useState(false)
  const toggle = () => setOpen((now) => !now)
  const onTap = useDoubleTap(toggle)
  const [sheet, setSheet] = useState<'toc' | 'settings' | 'report' | null>(null)
  const [reports, setReports] = useState(0)
  const close = () => setSheet(null)

  const jump = (n: number) => {
    setOpen(false)
    if (!chapters.some((one) => one.n === n)) return onOpen(n)
    const at = { n, index: 0, frac: 0 }
    exact.current = at
    setView(({ id, mode }) => ({ id: id + 1, mode, at, resumed: false }))
    if (paged) setPlace({ n, at: { page: 1 } })
  }

  const icon = { size: 20, color: fg }
  const tools: ReaderTool[] = [
    { key: 'toc', label: 'Mục lục', icon: <ListIcon {...icon} />, onPress: () => setSheet('toc') },
    { key: 'settings', label: 'Cài đặt đọc', icon: <GearSixIcon {...icon} />, onPress: () => setSheet('settings') },
    { key: 'comments', label: 'Bình luận', icon: <ChatCircleIcon {...icon} />, onPress: () => openHref(`/truyen/${slug}/binh-luan?chapter=${chapter.n}`) },
    { key: 'report', label: 'Báo lỗi', icon: <FlagIcon {...icon} />, onPress: () => { setReports((now) => now + 1); setSheet('report') } },
  ]
  const page = [styles.fill, { paddingTop: top, backgroundColor: bg }]
  const shared = { chapters, status, loadNext, eager, bg, fg }

  return (
    <View style={styles.fill}>
      {paged ? (
        <View testID="reader-page" style={page}>
          <ComicPager key={view.id} {...shared} at={view.at} rtl={settings.direction === 'rtl'} onTurn={turnTo} onBefore={(n) => onOpen(n, true)} onMenu={toggle} />
        </View>
      ) : (
        <Pressable testID="reader-page" accessible={false} onPress={onTap} style={page}>
          <ComicScroll key={view.id} {...shared} slug={slug} start={view.at} resumed={view.resumed} gap={gap} onSpot={onSpot} onJump={jump} />
        </Pressable>
      )}
      <ReaderBar
        key={view.mode} mode={view.mode} slug={slug} title={`Chương ${chapter.n}: ${chapter.title}`} tools={tools} bg={bg} fg={fg} open={open} onToggle={toggle}
        progress={paged ? pageProgressText(view.at.index + 1, count, chapter.n, total) : progressText(chapter.n, total)}
        footer={paged && count > 1 && (
          <Slider
            accessibilityLabel="Chọn trang" minimumValue={1} maximumValue={count} step={1} value={view.at.index + 1} inverted={settings.direction === 'rtl'}
            onValueChange={(to) => turnTo(chapter.n, Math.round(to) - 1)} minimumTrackTintColor={c.ac} maximumTrackTintColor={`${fg}4d`} thumbTintColor={c.ac} style={styles.slider}
          />
        )}
      />
      <TocSheet slug={slug} current={chapter.n} total={total} open={sheet === 'toc'} onPick={jump} onClose={close} />
      <ComicSettingsSheet open={sheet === 'settings'} onClose={close} settings={settings} onChange={update} />
      <ReportSheet key={reports} slug={slug} n={chapter.n} open={sheet === 'report'} onClose={close} />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  slider: { height: 44, marginHorizontal: 12, marginTop: 4 },
})
