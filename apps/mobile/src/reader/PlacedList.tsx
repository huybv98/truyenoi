import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react'

/** A point of a list: a row, and how far down it (0–1). */
export interface Spot { index: number; frac: number }

/** How near the end of the rows asks for more. FlashList draws this far beyond the screen, so those rows have their real height. */
const AHEAD = 600
const TRIES = 5

/**
 * A long list with rows of any height that opens with `start` at the top edge of the screen, and says which spot is there
 * from then on: never before, or the way to a saved place would be taken for the reading of it. The spot stays when rows
 * above it get their real height, when rows are added at the end, and when `layout` changes: it names all that gives every
 * row another height. Another `start` needs a new `key`.
 */
export function PlacedList<T extends { key: string; kind: string }>({ rows, renderRow, footer, start, layout, onSpot, onNearEnd }: {
  rows: T[]; renderRow: (row: T) => ReactElement; footer: ReactElement; start: Spot; layout: string; onSpot: (spot: Spot) => void; onNearEnd: () => void
}) {
  const list = useRef<FlashListRef<T>>(null)
  const scrolled = useRef(0)
  // Where the list is; until `placed`, where it has to go.
  const spot = useRef(start)
  const placed = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [shown, setShown] = useState(start.index === 0 && start.frac === 0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const nearEnd = () => {
    const last = list.current?.getLayout(rows.length - 1)
    // A guessed height could ask for a chapter that nobody comes near, and that counts as a read.
    if (!placed.current || !list.current || !last?.isHeightMeasured) return
    if (last.y + last.height + list.current.getFirstItemOffset() - scrolled.current - list.current.getWindowSize().height <= AHEAD) onNearEnd()
  }
  const look = () => {
    if (!placed.current || !list.current) return
    const index = Math.max(0, list.current.getFirstVisibleIndex())
    const row = list.current.getLayout(index)
    if (!row) return
    const y = scrolled.current - list.current.getFirstItemOffset() - row.y
    spot.current = { index, frac: row.height > 0 ? Math.min(1, Math.max(0, y / row.height)) : 0 }
    onSpot(spot.current)
    nearEnd()
  }
  // Not FlashList's initialScrollIndex: 2.3.3 then moves the rows up to that one to better guesses of their heights and
  // leaves those below where they were, so that they lie over each other for good. A place in a row that was never drawn is
  // a guess, too: go there, let it be measured, and look again.
  const go = (tries: number) => {
    const { index, frac } = spot.current
    const row = list.current?.getLayout(index)
    if (!list.current || !row) return
    // One point into the row: FlashList holds on to the row at the edge, and that must not be the one above.
    const target = list.current.getFirstItemOffset() + row.y + (index === 0 && frac === 0 ? 0 : Math.max(1, frac * row.height))
    const there = !!row.isHeightMeasured && Math.abs(scrolled.current - target) <= 1
    if (there || tries === 0) {
      placed.current = true
      setShown(true)
      // It never gets there when the content ends less than a screen below. Then the place is not a new one either.
      if (there) look()
      else nearEnd()
      return
    }
    list.current.scrollToOffset({ offset: target, animated: false })
    timer.current = setTimeout(() => go(tries - 1), 100)
  }
  const again = useRef(go)
  useLayoutEffect(() => { again.current = go })
  useLayoutEffect(() => {
    if (!placed.current) return
    placed.current = false
    timer.current = setTimeout(() => again.current(TRIES), 0)
  }, [layout])

  return (
    <FlashList
      ref={list}
      testID="reader-list"
      data={rows}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.kind}
      renderItem={({ item }) => renderRow(item)}
      ListFooterComponent={footer}
      drawDistance={AHEAD}
      scrollEnabled={shown}
      style={!shown && { opacity: 0 }}
      onLoad={() => go(TRIES)}
      onCommitLayoutEffect={nearEnd}
      onScroll={({ nativeEvent }) => { scrolled.current = nativeEvent.contentOffset.y; look() }}
    />
  )
}
