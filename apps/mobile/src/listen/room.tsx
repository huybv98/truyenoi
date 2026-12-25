import { useIsFocused } from 'expo-router'
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { useNowPlaying } from './ListenProvider'

// The mini player lies over the screens, above the bar that a screen has at its bottom. Bars say how high they are, and
// screens leave the room that it takes.

/** Between the tools of a reader and the player, and above it. */
export const FLOAT = 8

/** `gap` is what lies below a bar that floats over its screen, as the tools of the readers do; the player floats with it. */
interface Bar { height: number; gap: number; hidden: boolean }

const OpenBar = createContext<{ bar: Bar | null; showBar: (bar: Bar | null) => void; setHeight: (height: number) => void }>({ bar: null, showBar: () => {}, setHeight: () => {} })
const Room = createContext(0)
const OwnBar = createContext<(bar: Bar | null) => void>(() => {})

/** Around the screens and the mini player. */
export function RoomProvider({ children }: { children: ReactNode }) {
  const [bar, showBar] = useState<Bar | null>(null)
  const [height, setHeight] = useState(0)
  const open = useMemo(() => ({ bar, showBar, setHeight }), [bar])
  // Also where it is hidden just now: a screen below must not move when it comes back.
  const room = useNowPlaying() ? height : 0
  return <OpenBar value={open}><Room value={room}>{children}</Room></OpenBar>
}

/** The bar of the open screen, and where the mini player says how high it is. */
export const useOpenBar = () => useContext(OpenBar)

/** What the mini player covers at the bottom of every screen; 0 without one. A screen with a bar of its own adds it to the end of its content. */
export const useRoom = (): number => useContext(Room)

/** How far the top edge of the player is from the bottom of a reader; null while it is not shown there. */
export function usePlayerTop(): number | null {
  const { bar } = useOpenBar()
  const room = useRoom()
  return room > 0 && bar && !bar.hidden ? bar.gap + bar.height + FLOAT + room : null
}

/** Around each screen: leaves the room below it, unless it has a bar. */
export function Screen({ children }: { children: ReactNode }) {
  const [bar, setBar] = useState<Bar | null>(null)
  const { showBar } = useOpenBar()
  const focused = useIsFocused()
  const room = useRoom()
  useLayoutEffect(() => { if (focused) showBar(bar) }, [focused, bar, showBar])
  return <OwnBar value={setBar}><View style={[styles.fill, !bar && { paddingBottom: room }]}>{children}</View></OwnBar>
}

/**
 * For what stands at the bottom of a screen: give the result to its `onLayout`, and the mini player stands above it. With
 * `hidden` there is no mini player on this screen.
 */
export function useBottomBar({ gap = 0, hidden = false }: { gap?: number; hidden?: boolean } = {}): (event: LayoutChangeEvent) => void {
  const setBar = useContext(OwnBar)
  const [height, setHeight] = useState(0)
  useLayoutEffect(() => {
    setBar({ height, gap, hidden })
    return () => setBar(null)
  }, [setBar, height, gap, hidden])
  return useCallback((event) => setHeight(event.nativeEvent.layout.height), [])
}

const styles = StyleSheet.create({ fill: { flex: 1 } })
