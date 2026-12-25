import { COMIC_AHEAD, pageLabel, placeShare } from '@truyenoi/api/reader'
import type { Chapter } from '@truyenoi/api/types'
import { Image } from 'expo-image'
import { useMemo, useState } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { imageUrl } from '@/api/url'
import { ChainEnd, ChapterEnd } from './ChapterEnd'
import { PlacedList, type Spot } from './PlacedList'
import { RetryPage } from './RetryPage'
import { comicOffset, isSized, pageHeight, spotY, type PageSpot } from './comic-place'
import type { ChainStatus } from './use-chain'

export type ComicChapter = Extract<Chapter, { kind: 'comic' }>
/** A spot of chapter `n`. */
export interface ComicSpot extends PageSpot { n: number }

/** A chapter is its pages (`i`) and its end. */
interface Row { key: string; kind: 'page' | 'end'; chapter: ComicChapter; i: number }

const rowsOf = (chapter: ComicChapter): Row[] =>
  [...chapter.pages.map((_, i): Row => ({ key: `${chapter.n}/${i}`, kind: 'page', chapter, i })), { key: `${chapter.n}/end`, kind: 'end', chapter, i: 0 }]

/**
 * The chapters of a comic below each other, from `start` on. The height of every page is known before its picture is there,
 * and stays when that fails. `onSpot` gets the spot at the top edge, and its 0–1 share of the chapter as the server keeps it.
 * `eager`: the next chapter is loaded while the last pages come near, not only at their end.
 */
export function ComicScroll({ slug, chapters, status, loadNext, start, resumed, gap, eager, bg, fg, onSpot, onJump }: {
  slug: string; chapters: ComicChapter[]; status: ChainStatus; loadNext: () => void; start: ComicSpot; resumed: boolean; gap: number; eager: boolean
  bg: string; fg: string; onSpot: (spot: ComicSpot, offset: number) => void; onJump: (n: number) => void
}) {
  const { width, height } = useWindowDimensions()
  const rows = useMemo(() => chapters.flatMap(rowsOf), [chapters])
  const last = chapters[chapters.length - 1]
  const more = () => { if (status === 'more') loadNext() }

  const place = ({ index, frac }: Spot) => {
    const { kind, chapter: { n, pages }, i } = rows[index]
    const at = kind === 'page' ? { index: i, frac } : { index: Math.max(0, pages.length - 1), frac: 1 }
    const y = spotY(pages, width, gap, at)
    onSpot({ n, ...at }, kind === 'page' ? placeShare(comicOffset(pages, width, gap, y)) : 1)
    const near = spotY(pages, width, gap, { index: Math.max(0, pages.length - COMIC_AHEAD.lastPages), frac: 0 }) - y - height
    if (eager && n === last.n && near <= COMIC_AHEAD.within) more()
  }

  return (
    <PlacedList
      // A chapter without pages has its end only.
      start={{ index: rows.findIndex(({ kind, chapter, i }) => chapter.n === start.n && (kind === 'end' || i === start.index)), frac: start.frac }}
      resumed={resumed}
      ended={status === 'end'}
      layout={[width, gap].join()}
      rows={rows}
      renderRow={({ kind, chapter, i }) => (kind === 'end'
        ? <ChapterEnd slug={slug} chapter={chapter} color={fg} onJump={onJump} />
        : <Page page={chapter.pages[i]} label={pageLabel(chapter.n, i + 1)} width={width} gap={gap} bg={bg} fg={fg} />)}
      footer={<ChainEnd status={status} color={fg} onRetry={loadNext} />}
      onSpot={place}
      onNearEnd={more}
    />
  )
}

function Page({ page, label, width, gap, bg, fg }: { page: ComicChapter['pages'][number]; label: string; width: number; gap: number; bg: string; fg: string }) {
  // The list gives this row to other pages later: only the one that failed is broken.
  const [failed, setFailed] = useState<string | null>(null)
  const size = { width, height: pageHeight(page, width) }
  return (
    <View style={{ paddingBottom: gap }}>
      {failed === label ? (
        <View style={[size, styles.failed]}><RetryPage label={label} bg={bg} fg={fg} onPress={() => setFailed(null)} /></View>
      ) : (
        // "cover" leaves no line of the background between two pages where a height is not a whole number of pixels.
        <Image source={imageUrl(page.url)} recyclingKey={label} contentFit={isSized(page) ? 'cover' : 'contain'} accessible accessibilityLabel={label} onError={() => setFailed(label)} style={size} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({ failed: { alignItems: 'center', justifyContent: 'center' } })
