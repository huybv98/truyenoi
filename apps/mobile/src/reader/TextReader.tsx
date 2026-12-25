import { placeShare, progressText } from '@truyenoi/api/reader'
import { RBG } from '@truyenoi/api/reader-settings'
import type { Chapter, TextSettings } from '@truyenoi/api/types'
import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle'
import { FlagIcon } from 'phosphor-react-native/src/icons/Flag'
import { ListIcon } from 'phosphor-react-native/src/icons/List'
import { MoonIcon } from 'phosphor-react-native/src/icons/Moon'
import { SunIcon } from 'phosphor-react-native/src/icons/Sun'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { openHref } from '@/nav/href'
import { FONT, GUTTER } from '@/theme/tokens'
import { Text, useTextScale } from '@/ui/Text'
import { ChainEnd, ChapterEnd } from './ChapterEnd'
import { Paragraph } from './Inline'
import { PlacedList, type Spot } from './PlacedList'
import { ReaderBar, type ReaderTool } from './ReaderBar'
import { ReportSheet } from './ReportSheet'
import { TextSettingsSheet } from './TextSettingsSheet'
import { TocSheet } from './TocSheet'
import { cumulative, fromOffset, toOffset } from './text-place'
import type { ChainStatus } from './use-chain'
import { useDoubleTap } from './use-double-tap'
import { useReadProgress } from './use-read-progress'
import { useReaderSettings } from './use-reader-settings'
import type { SavedPlace } from './use-saved-place'

type TextChapter = Extract<Chapter, { kind: 'text' }>
/** A chapter is its head, its paragraphs (`i`) and its end. `cum` is what text-place.ts counts with. */
interface Row { key: string; kind: 'head' | 'p' | 'end'; chapter: TextChapter; cum: number[]; i: number }

function rowsOf(chapter: TextChapter): Row[] {
  const cum = cumulative(chapter.paragraphs)
  const row = (kind: Row['kind'], i = 0): Row => ({ key: `${chapter.n}/${kind}${i}`, kind, chapter, cum, i })
  return [row('head'), ...chapter.paragraphs.map((_, i) => row('p', i)), row('end')]
}

/**
 * Reads the text chapters of a chain in one list, from the first one's `saved` place on. The place of reading is the row at
 * the top edge of the list; everything that is said about "the chapter" means that row's. `onOpen` opens a chapter that is
 * not in the chain; give this a new `key` for a new chain.
 */
export function TextReader({ slug, chapters, status, loadNext, saved, onOpen }: {
  slug: string; chapters: Chapter[]; status: ChainStatus; loadNext: () => void; saved: SavedPlace; onOpen: (n: number) => void
}) {
  const [settings, update] = useReaderSettings('text')
  const { bg, fg } = RBG[settings.bg]
  const scale = useTextScale()
  const { width } = useWindowDimensions()
  const { top } = useSafeAreaInsets()
  const rows = useMemo(() => chapters.flatMap((chapter) => (chapter.kind === 'text' ? rowsOf(chapter) : [])), [chapters])

  // A jump within the chain opens the list anew: `id` is its key.
  const [start, setStart] = useState<Spot & { id: number }>(() => {
    if (!saved.offset) return { id: 0, index: 0, frac: 0 }
    const { index, frac } = fromOffset(rows[0].cum, saved.offset)
    return { id: 0, index: index + 1, frac }
  })

  // null until the list is where it should open: nothing is sent before.
  const [place, setPlace] = useState<{ n: number; offset: number } | null>(null)
  const { chapter } = rows.find((row) => row.chapter.n === place?.n) ?? rows[0]
  const report = useReadProgress(slug, chapter.n)
  useEffect(() => { if (place) report({ offset: place.offset }) }, [report, place])
  const onSpot = (at: Spot) => {
    const { kind, chapter: { n }, cum, i } = rows[at.index]
    const offset = kind === 'p' ? placeShare(toOffset(cum, i, at.frac)) : kind === 'head' ? 0 : 1
    setPlace((now) => {
      if (now?.n === n && now.offset === offset) return now
      // There may be a place that the server could not tell: only reading on replaces it.
      return !now && !saved.known && n === rows[0].chapter.n && offset === 0 ? now : { n, offset }
    })
  }

  const [open, setOpen] = useState(false)
  const toggle = () => setOpen((now) => !now)
  const onTap = useDoubleTap(toggle)
  const [sheet, setSheet] = useState<'toc' | 'text' | 'report' | null>(null)
  const [reports, setReports] = useState(0)
  const close = () => setSheet(null)
  const [lastLight, setLastLight] = useState<TextSettings['bg']>('paper')

  const jump = (n: number) => {
    setOpen(false)
    const index = rows.findIndex((row) => row.chapter.n === n)
    if (index === -1) return onOpen(n)
    setStart(({ id }) => ({ id: id + 1, index, frac: 0 }))
  }

  const dark = settings.bg === 'black'
  const icon = { size: 20, color: fg }
  const tools: ReaderTool[] = [
    { key: 'toc', label: 'Mục lục', icon: <ListIcon {...icon} />, onPress: () => setSheet('toc') },
    { key: 'text', label: 'Chữ và màu', icon: <Text style={[styles.letters, { color: fg }]}>Aa</Text>, onPress: () => setSheet('text') },
    {
      key: 'bg', label: dark ? 'Nền sáng' : 'Nền tối', icon: dark ? <SunIcon {...icon} /> : <MoonIcon {...icon} />,
      onPress: () => { if (!dark) setLastLight(settings.bg); update({ bg: dark ? lastLight : 'black' }) },
    },
    { key: 'comments', label: 'Bình luận', icon: <ChatCircleIcon {...icon} />, onPress: () => openHref(`/truyen/${slug}/binh-luan?chapter=${chapter.n}`) },
    { key: 'report', label: 'Báo lỗi', icon: <FlagIcon {...icon} />, onPress: () => { setReports((now) => now + 1); setSheet('report') } },
  ]

  const { fontSize, lineHeight, font } = settings
  const words = { color: fg, fontFamily: font === 'serif' ? FONT.read : FONT.ui }
  const text = { ...words, fontSize, lineHeight: fontSize * lineHeight }
  const heading = { ...words, fontSize: 1.2 * fontSize, lineHeight: 1.2 * fontSize * lineHeight, fontWeight: 700 } as const
  const paragraph = [styles.text, { paddingBottom: 0.8 * fontSize * scale }]
  const renderRow = ({ kind, chapter: own, i }: Row) => {
    if (kind === 'p') return <View style={paragraph}><Paragraph text={own.paragraphs[i]} style={text} /></View>
    if (kind === 'end') return <ChapterEnd slug={slug} chapter={own} color={fg} onJump={jump} />
    return <View style={[styles.text, styles.head]}><Text accessibilityRole="header" style={heading}>Chương {own.n}: {own.title}</Text></View>
  }

  return (
    <View style={styles.fill}>
      <Pressable testID="reader-page" accessible={false} onPress={onTap} style={[styles.fill, { paddingTop: top, backgroundColor: bg }]}>
        <PlacedList
          key={start.id}
          start={start}
          resumed={start.id === 0 && (saved.offset !== null || !saved.known)}
          ended={status === 'end'}
          layout={[fontSize, lineHeight, font, scale, width].join()}
          rows={rows}
          renderRow={renderRow}
          footer={<ChainEnd status={status} color={fg} onRetry={loadNext} />}
          onSpot={onSpot}
          onNearEnd={() => { if (status === 'more') loadNext() }}
        />
      </Pressable>
      <ReaderBar slug={slug} title={`Chương ${chapter.n}: ${chapter.title}`} progress={progressText(chapter.n, chapter.story.chapterCount)} tools={tools} bg={bg} fg={fg} open={open} onToggle={toggle} />
      <TocSheet slug={slug} current={chapter.n} total={chapter.story.chapterCount} open={sheet === 'toc'} onPick={jump} onClose={close} />
      <TextSettingsSheet open={sheet === 'text'} onClose={close} settings={settings} onChange={update} />
      <ReportSheet key={reports} slug={slug} n={chapter.n} open={sheet === 'report'} onClose={close} />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  text: { paddingHorizontal: GUTTER },
  // In the row, not around the list: the place in the chapter is counted from the top edge of the rows.
  head: { paddingTop: 24, paddingBottom: 16 },
  letters: { fontSize: 18, lineHeight: 20, fontWeight: 600 },
})
