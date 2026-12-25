import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { View } from 'react-native'

/** A point of a list: a row, and how far down it (0–1). */
export interface Spot { index: number; frac: number }

/**
 * How near the end of the rows asks for more. It is also FlashList's draw distance, which splits twice that by the way of
 * scrolling: 840 ahead on the way down, 360 after a move up. A row that was never drawn has only a guessed height.
 */
const AHEAD = 600
/** How long the list must be where it was sent, as it can still be pushed away; and when it is sent again. */
const CALM_MS = 100
/** Nobody waits longer than this for the text, wherever the list is by then. */
const LIMIT_MS = 3000

/**
 * A long list with rows of any height that opens with `start` at the top edge of the screen, and says which spot is there
 * from then on: never before, or the way to a saved place would be taken for the reading of it. The spot stays when rows
 * above it get their real height, when rows are added at the end, and when `layout` changes: it names all that gives every
 * row another height. Another `start` needs a new `key`.
 *
 * `ended`: nothing follows these rows. Then the spot at the bottom of the list is the end of the last row, or a last chapter
 * shorter than the screen would never be the one that is read. If the list opens there because `resumed` says that `start`
 * is a saved place, it says nothing until someone moves it.
 */
export function PlacedList<T extends { key: string; kind: string }>({ rows, renderRow, footer, start, resumed, ended, layout, onSpot, onNearEnd }: {
  rows: T[]; renderRow: (row: T) => ReactElement; footer: ReactElement; start: Spot; resumed: boolean; ended: boolean; layout: string; onSpot: (spot: Spot) => void; onNearEnd: () => void
}) {
  const list = useRef<FlashListRef<T>>(null)
  const scrolled = useRef(0)
  const footerHeight = useRef(0)
  // Where the list is; until `there`, where it has to go. `late`: still on the way, but not hidden any more.
  const spot = useRef(start)
  const phase = useRef<'new' | 'going' | 'late' | 'there'>('new')
  const untouched = useRef(resumed)
  const sent = useRef(NaN)
  const thereSince = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const limit = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [shown, setShown] = useState(start.index === 0 && start.frac === 0)
  const stop = () => { clearTimeout(timer.current); clearTimeout(limit.current) }
  useEffect(() => stop, [])

  // From the bottom edge of the screen to the end of the rows. Unknown while the last height is a guess: that could ask for a
  // chapter that nobody comes near, and that counts as a read.
  const left = () => {
    const last = list.current?.getLayout(rows.length - 1)
    if (!list.current || !last?.isHeightMeasured) return Infinity
    return last.y + last.height + list.current.getFirstItemOffset() - scrolled.current - list.current.getWindowSize().height
  }
  // What can change without a move: more rows are needed, or the list turns out to be at its very end.
  const checkEnd = () => {
    if (phase.current !== 'there') return false
    if (left() <= AHEAD) onNearEnd()
    if (!ended || left() + footerHeight.current > 1) return false
    if (!untouched.current) onSpot({ index: rows.length - 1, frac: 1 })
    return true
  }
  const look = () => {
    if (phase.current !== 'there' || !list.current) return
    const index = Math.max(0, list.current.getFirstVisibleIndex())
    const row = list.current.getLayout(index)
    if (!row) return
    const y = scrolled.current - list.current.getFirstItemOffset() - row.y
    spot.current = { index, frac: row.height > 0 ? Math.min(1, Math.max(0, y / row.height)) : 0 }
    if (!checkEnd()) onSpot(spot.current)
  }

  // Not FlashList's initialScrollIndex: 2.3.3 then moves the rows up to that one to better guesses of their heights and
  // leaves those below where they were, so that they lie over each other for good. A place in a row that was never drawn is
  // a guess, too: go there, and with all that the list then says about itself (where it is, a new height) look again. On a
  // busy phone that comes late, so no number of tries or milliseconds means that the list is there.
  const approach = () => {
    if (phase.current !== 'going' && phase.current !== 'late') return
    clearTimeout(timer.current)
    const { index, frac } = spot.current
    const row = list.current?.getLayout(index)
    if (!list.current || !row) return
    // One point into the row: FlashList holds on to the row at the edge, and that must not be the one above.
    const wanted = list.current.getFirstItemOffset() + row.y + (index === 0 && frac === 0 ? 0 : Math.max(1, frac * row.height))
    // Less than a screen may follow. Then it goes as far as it can, and the spot at the top edge is not a new place either.
    const target = Math.min(wanted, Math.max(0, scrolled.current + left() + footerHeight.current))
    if (!row.isHeightMeasured || Math.abs(scrolled.current - target) > 1) {
      thereSince.current = 0
      // Not twice to the same point: a list that is there already would not say so again, and its answer may have got lost.
      sent.current = target === sent.current ? target + 0.5 : target
      list.current.scrollToOffset({ offset: sent.current, animated: false })
    } else if (thereSince.current === 0) {
      thereSince.current = Date.now()
    } else if (Date.now() - thereSince.current >= CALM_MS) {
      const inTime = phase.current === 'going'
      stop()
      phase.current = 'there'
      setShown(true)
      if (!checkEnd() && target === wanted && inTime) onSpot(spot.current)
      return
    }
    timer.current = setTimeout(() => again.current.approach(), CALM_MS)
  }
  const go = () => {
    stop()
    phase.current = 'going'
    thereSince.current = 0
    limit.current = setTimeout(() => { phase.current = 'late'; untouched.current = true; setShown(true) }, LIMIT_MS)
    approach()
  }
  const again = useRef({ approach, go })
  useLayoutEffect(() => { again.current = { approach, go } })
  useLayoutEffect(() => { if (phase.current !== 'new') again.current.go() }, [layout])

  return (
    <FlashList
      ref={list}
      testID="reader-list"
      data={rows}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.kind}
      renderItem={({ item }) => renderRow(item)}
      ListFooterComponent={<View onLayout={({ nativeEvent }) => { footerHeight.current = nativeEvent.layout.height; checkEnd() }}>{footer}</View>}
      drawDistance={AHEAD}
      scrollEnabled={shown}
      style={!shown && { opacity: 0 }}
      onLoad={() => { if (phase.current === 'new') go() }}
      onCommitLayoutEffect={() => { approach(); checkEnd() }}
      // From here on the place is theirs, wherever the list was.
      onScrollBeginDrag={() => { stop(); phase.current = 'there'; untouched.current = false; checkEnd() }}
      onScroll={({ nativeEvent }) => {
        const moved = Math.abs(nativeEvent.contentOffset.y - scrolled.current) > 1
        scrolled.current = nativeEvent.contentOffset.y
        approach()
        // The last answers to `approach` can come after it is done. A screen reader moves the list without a drag.
        if (moved || !untouched.current) look()
      }}
    />
  )
}
