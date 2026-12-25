import { measureFirstChildLayout, measureItemLayout, measureParentSize } from '@shopify/flash-list/dist/recyclerview/utils/measureLayout'
import { act, screen } from '@testing-library/react-native'
import type { Ref } from 'react'
import { ScrollView, StyleSheet, type ViewStyle } from 'react-native'
import { settle } from '../lists'

// A phone for FlashList, which measures and scrolls through native code: every row gets a height from its own text and
// styles, a list moves where it is told and says so afterwards, and it holds its place when rows above it change.

/** What React made for one native view. */
interface Host { type: string; props: Record<string, unknown> & { style?: ViewStyle }; children: (Host | { text: string })[]; parent: Host | null }
interface Fiber { type: unknown; stateNode: Host; child: Fiber | null; alternate: Fiber | null }

export const WIDTH = 390
/** Of what is seen of the list at once. */
export const VIEW = 800

const isHost = (node: Host | { text: string }): node is Host => 'type' in node
const styleOf = (host: Host): ViewStyle & { fontSize?: number; lineHeight?: number } => StyleSheet.flatten(host.props.style) ?? {}
const inFlow = (host: Host) => host.children.filter(isHost).filter((child) => styleOf(child).position !== 'absolute')
/** A picture says its label. */
export const wordsOf = (node: Host | { text: string }): string => (isHost(node) ? node.children.map(wordsOf).join('') || String(node.props.accessibilityLabel ?? '') : node.text)
const px = (...sizes: unknown[]): number => sizes.reduce<number>((sum, size) => sum + (typeof size === 'number' ? size : 0), 0)

/** The first native view of a component. */
function hostOf(component: unknown): Host {
  const { child, alternate } = (component as { _reactInternals: Fiber })._reactInternals
  let fiber = child ?? alternate?.child
  while (fiber && typeof fiber.type !== 'string') fiber = fiber.child ?? fiber.alternate?.child
  if (!fiber) throw new Error('nothing was drawn')
  return fiber.stateNode
}

function heightOf(host: Host): number {
  const s = styleOf(host)
  const kids = inFlow(host).map(heightOf)
  const content = typeof s.height === 'number' ? s.height
    : host.type === 'Text' ? Math.max(1, Math.ceil((wordsOf(host).length * (s.fontSize ?? 16)) / 2 / (WIDTH - 32))) * (s.lineHeight ?? 24)
    : s.flexDirection === 'row' ? Math.max(0, ...kids)
    : px(...kids, ...kids.slice(1).map(() => s.gap))
  const padding = px(s.paddingTop ?? s.paddingVertical ?? s.padding, s.paddingBottom ?? s.paddingVertical ?? s.padding)
  return Math.max(px(s.minHeight), content + padding) + px(s.marginTop ?? s.marginVertical ?? s.margin, s.marginBottom ?? s.marginVertical ?? s.margin)
}

/** How long a list takes to say where it is. A busy phone needs far more than one frame. */
let late = 16
export const reportAfter = (ms: number): void => { late = ms }

const offsets = new WeakMap<Host, number>()
const contentOf = (list: Host) => list.children.filter(isHost).at(-1)!
/** The view that holds the rows, and what lies above it. */
const rowsOf = (list: Host) => {
  const parts = inFlow(contentOf(list))
  // An empty view that FlashList measures stands right before it.
  const at = parts.findIndex((part) => styleOf(part).height === 0) + 1
  return { rows: parts[at], above: px(...parts.slice(0, at).map(heightOf)), below: parts.slice(at + 1) }
}

/** Tells the list when a row changed its height by itself, as a comment list does when it has loaded, and how high its foot is. */
const watched = new WeakSet<Host>()
function watch(list: Host): void {
  if (watched.has(list)) return
  watched.add(list)
  const told = new WeakMap<Host, number>()
  const timer = setInterval(() => {
    if (!list.parent) return clearInterval(timer)
    // A list at its end goes up with it when the content gets shorter.
    const end = Math.max(0, heightOf(contentOf(list)) - VIEW)
    if ((offsets.get(list) ?? 0) > end) scroll(list, end)
    const { rows, below } = rowsOf(list)
    for (const row of [...rows.children.filter(isHost), ...below.flatMap((part) => [part, ...part.children.filter(isHost)])]) {
      const height = heightOf(row)
      if (told.get(row) === height) continue
      told.set(row, height);
      (row.props.onLayout as ((event: object) => void) | undefined)?.({ nativeEvent: { layout: { x: 0, y: px(styleOf(row).top), width: WIDTH, height } } })
    }
  }, 50)
}

function scroll(list: Host, y: number): void {
  const height = heightOf(contentOf(list))
  // A phone moves by whole pixels, here 2.625 to a dp: it can stop just above the point it was sent to.
  const to = Math.floor(Math.min(Math.max(0, y), Math.max(0, height - VIEW)) * 2.625) / 2.625
  if (to === (offsets.get(list) ?? 0)) return
  offsets.set(list, to)
  setTimeout(() => {
    const onScroll = list.props.onScroll as (event: object) => void
    onScroll({ nativeEvent: { contentOffset: { x: 0, y: offsets.get(list) }, contentSize: { width: WIDTH, height: heightOf(contentOf(list)) }, layoutMeasurement: { width: WIDTH, height: VIEW } } })
  }, late)
}

// The place is held by the native list, which follows a view of no height that FlashList moves.
jest.mock('@shopify/flash-list/dist/recyclerview/components/ScrollAnchor', () => {
  const { createElement, useImperativeHandle, useLayoutEffect, useRef, useState } = jest.requireActual<typeof import('react')>('react')
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return {
    ScrollAnchor: ({ scrollAnchorRef }: { scrollAnchorRef: Ref<object> }) => {
      const view = useRef(null)
      const before = useRef(0)
      const [y, setY] = useState(0)
      useImperativeHandle(scrollAnchorRef, () => ({ scrollBy: (by: number) => setY((now) => now + by) }), [])
      useLayoutEffect(() => {
        if (y !== before.current) mockMoved(view.current, y - before.current)
        before.current = y
      }, [y])
      return createElement(View, { ref: view, style: { position: 'absolute', height: 0, top: y } })
    },
  }
})
function mockMoved(anchor: unknown, by: number): void {
  let list: Host | null = hostOf(anchor)
  while (list && list.type !== 'RCTScrollView') list = list.parent
  if (list) scroll(list, (offsets.get(list) ?? 0) + by)
}

beforeEach(() => {
  late = 16
  const box = (y: number, height: number) => ({ x: 0, y, width: WIDTH, height })
  jest.mocked(measureParentSize).mockImplementation(() => box(0, VIEW))
  jest.mocked(measureFirstChildLayout).mockImplementation((_, parent) => {
    const list = hostOf(parent).children.filter(isHost)[0]
    watch(list)
    return box(rowsOf(list).above, 0)
  })
  jest.mocked(measureItemLayout).mockImplementation((row) => box(0, heightOf(hostOf(row))))
  jest.mocked((ScrollView as unknown as { prototype: { scrollTo: (to: { y: number }) => void } }).prototype.scrollTo).mockImplementation(function scrollTo(this: unknown, { y }: { y: number }) { scroll(hostOf(this), y) })
})

const hostWith = (testID: string): Host => (screen.getByTestId(testID) as unknown as { instance: Host }).instance

/** The row at the top edge: its words, and how much of it is above the edge. */
export function atTop(testID = 'reader-list'): { words: string; frac: number; y: number } {
  const list = hostWith(testID)
  const { rows, above } = rowsOf(list)
  const y = (offsets.get(list) ?? 0) - above
  const row = rows.children.filter(isHost).find((host) => { const top = px(styleOf(host).top); return top <= y + 0.5 && y + 0.5 < top + heightOf(host) })
  if (!row) throw new Error(`nothing is drawn at ${y}`)
  return { words: wordsOf(row), frac: (y - px(styleOf(row).top)) / heightOf(row), y }
}

/** The words of the rows that can be seen, from the top. */
export function inView(testID = 'reader-list'): string[] {
  const list = hostWith(testID)
  const { rows, above } = rowsOf(list)
  const y = (offsets.get(list) ?? 0) - above
  return rows.children.filter(isHost).map((host) => ({ host, top: px(styleOf(host).top) })).filter(({ host, top }) => top + heightOf(host) > y && top < y + VIEW)
    .sort((a, b) => a.top - b.top).map(({ host }) => wordsOf(host))
}

/** How far it is from the bottom edge to the end of the rows. */
export function rowsLeft(testID = 'reader-list'): number {
  const list = hostWith(testID)
  const { rows, above } = rowsOf(list)
  return above + px(styleOf(rows).height) - (offsets.get(list) ?? 0) - VIEW
}

/** Lets `ms` go by, and React draw as often as it would: what a list does next depends on what it has drawn. */
export async function rest(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 50) await settle(Math.min(left, 50))
}

/** Drags by `dy`, a screen at a time, as a finger does. */
export async function swipe(dy: number, testID = 'reader-list'): Promise<void> {
  await act(async () => (hostWith(testID).props.onScrollBeginDrag as (() => void) | undefined)?.())
  await glide(dy, testID)
}

/** Moves by `dy` as a screen reader or a keyboard does: the phone tells of no drag. */
export async function glide(dy: number, testID = 'reader-list'): Promise<void> {
  const list = hostWith(testID)
  for (let left = dy; left !== 0;) {
    const step = Math.sign(left) * Math.min(Math.abs(left), VIEW)
    left -= step
    await act(async () => scroll(list, (offsets.get(list) ?? 0) + step))
    await settle(20)
  }
  // The rows that came into view get their height, and the list has stopped.
  await rest(200)
}

/** Goes to the very end, also of what is loaded on the way. */
export async function toEnd(testID = 'reader-list'): Promise<void> {
  for (let before = -1; before !== atTop(testID).y;) {
    before = atTop(testID).y
    await swipe(Math.max(VIEW, rowsLeft(testID)), testID)
  }
}

/** Reads on until `words` stand at the top edge. */
export async function readTo(words: string | RegExp, testID = 'reader-list'): Promise<void> {
  const is = (text: string) => (typeof words === 'string' ? text.includes(words) : words.test(text))
  for (let steps = 0; steps < 400; steps++) {
    if (is(atTop(testID).words)) return
    await swipe(inView(testID).some(is) ? 40 : VIEW / 2, testID)
  }
  throw new Error(`${String(words)} did not come up`)
}
