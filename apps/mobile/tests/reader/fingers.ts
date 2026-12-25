// First: it replaces Reanimated, for the app and for this file.
import 'expo-router/testing-library'
import { VIEW, WIDTH } from './phone'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { StyleSheet, type ViewStyle } from 'react-native'
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import * as Reanimated from 'react-native-reanimated'
import { settle } from '../lists'

// Fingers on the page of the page mode: the phone tells the gesture of the page that is open about every touch.

type Touch = { id: number; x: number; y: number; absoluteX: number; absoluteY: number }
type Kind = 1 | 2 | 3 | 4
interface Gesture { handlerTag: number; detectorCallbacks: { jsEventHandler: (event: object) => void } }

// Reanimated's mock makes new values with every render, and works a style out only then. Here a value lasts as long as its
// component, and a style is worked out when it is read: React does not draw a zoom.
const useNew = Reanimated.useSharedValue
function useKept<T>(init: T) {
  const fresh = useNew(init)
  return useState(fresh)[0]
}
const live = (style: () => object) =>
  Object.defineProperties({}, Object.fromEntries(Object.keys(style()).map((key) => [key, { enumerable: true, get: () => Reflect.get(style(), key) }])))

const down = new Map<number, Touch>()
// Touches go to the page that the fingers came down on, wherever that is by now.
let under: Gesture | null = null

/** What the gestures told the phone they are: 3 is failed. A gesture that never ends would keep every later touch. */
export const ended: number[] = []
beforeEach(() => {
  ended.length = 0
  down.clear()
  under = null
  Object.assign(globalThis, { _setGestureStateSync: (_: number, state: number) => { ended.push(state) } })
  jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(useKept)
  jest.spyOn(Reanimated, 'useAnimatedStyle').mockImplementation(live as never)
})

/** The page that is open: its label, as "Chương 1, trang 2". */
export const pageOn = (): string => {
  const open = screen.getAllByTestId(/^zoom /).map((page) => String(page.props.testID).slice('zoom '.length))
  if (open.length !== 1) throw new Error(`open at once: ${open.join('; ')}`)
  return open[0]
}
export const zoomOf = (label = pageOn()): { s: number; x: number; y: number } => {
  const { transform } = StyleSheet.flatten(screen.getByTestId(`zoom ${label}`, { includeHiddenElements: true }).props.style) as ViewStyle
  const all: { translateX?: number; translateY?: number; scale?: number } = Object.assign({}, ...(Array.isArray(transform) ? transform : []))
  return { s: all.scale ?? NaN, x: all.translateX ?? NaN, y: all.translateY ?? NaN }
}

async function tell(eventType: Kind, ids: number[]): Promise<void> {
  if (down.size === ids.length && eventType === 1) under = getByGestureTestId(pageOn()) as unknown as Gesture
  const gesture = under
  if (!gesture) throw new Error('no page is touched')
  await act(async () => gesture.detectorCallbacks.jsEventHandler({
    handlerTag: gesture.handlerTag, state: 2, eventType, numberOfTouches: down.size, pointerType: 0,
    // As on a phone: a finger that goes up is still among all of them.
    allTouches: [...down.values()], changedTouches: ids.map((id) => down.get(id)),
  }))
}
const put = (id: number, x: number, y: number) => down.set(id, { id, x, y, absoluteX: x, absoluteY: y })

export const press = async (id: number, x: number, y = VIEW / 2) => { put(id, x, y); await tell(1, [id]) }
export const move = async (id: number, x: number, y = VIEW / 2) => { put(id, x, y); await tell(2, [id]) }
export const lift = async (id: number) => { await tell(3, [id]); down.delete(id) }
/** The phone takes the touches away, as when its own back gesture begins. */
export const taken = async () => { await tell(4, [...down.keys()]); down.clear() }

/** A tap counts after 250 ms; then React draws, and what that asked for comes. */
const wait = async () => { await settle(260); await settle(50); await settle(50) }
/** One tap at `x`, and the wait that shows whether it was half of a double one. */
export const tapAt = async (x: number, y?: number) => { await press(1, x, y); await lift(1); await wait() }
export const twiceAt = async (x: number, y?: number) => { await press(1, x, y); await lift(1); await settle(100); await press(1, x, y); await lift(1); await wait() }
export const drag = async (dx: number, dy = 0, from = WIDTH / 2) => {
  await press(1, from)
  for (const part of [0.25, 0.5, 0.75, 1]) await move(1, from + dx * part, VIEW / 2 + dy * part)
  await lift(1)
  await wait()
}
/** Two fingers `from` apart around the middle, and then `to`. */
export const pinch = async (from: number, to: number) => {
  await press(1, (WIDTH - from) / 2)
  await press(2, (WIDTH + from) / 2)
  await move(1, (WIDTH - to) / 2)
  await move(2, (WIDTH + to) / 2)
  await lift(1)
  await lift(2)
  await wait()
}

/** Jest has no layout: tells the page mode how large it is. */
export const layPager = async () => {
  await fireEvent(screen.getByTestId('comic-pager'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: VIEW } } })
  await settle(200)
}
