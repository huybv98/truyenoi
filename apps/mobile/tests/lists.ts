import { act, fireEvent, type screen } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'

type Node = ReturnType<typeof screen.getByText>
const views = (node: Node) => node.children.filter((child) => typeof child !== 'string')

/** Lets waiting timers, answers and renders run for `ms`. In steps: React renders between them, and a timer set by a render counts. */
export async function settle(ms = 0): Promise<void> {
  for (let left = ms; left >= 0; left -= 500) await act(async () => { await jest.advanceTimersByTimeAsync(Math.min(left, 500)) })
}

/** The phone tells whoever still listens that the app went to the back or came to the front. */
export const appState = (state: AppStateStatus) => act(async () => {
  const { calls, results } = jest.mocked(AppState.addEventListener).mock
  calls.forEach(([, handler], i) => { if (jest.mocked((results[i].value as { remove(): void }).remove).mock.calls.length === 0) handler(state) })
})

/** Leaves the app for `ms` and comes back. Meanwhile the clock runs but no timer does, as on a phone. */
export async function leaveApp(ms: number): Promise<void> {
  await appState('background')
  jest.setSystemTime(Date.now() + ms)
  await appState('active')
  await settle()
}

/**
 * Gives a vertical list the sizes a phone would: Jest has no layout, and without one a list mounts only its first items
 * and never says which are in view. Every item is `cell` high; `y` is how far the list is scrolled.
 */
export async function layOut(list: Node, { height, cell, y = 0 }: { height: number; cell: number; y?: number }): Promise<void> {
  const layout = (node: Node, top: number, high: number) => fireEvent(node, 'layout', { nativeEvent: { layout: { x: 0, y: top, width: 390, height: high } } })
  await layout(list, 0, height)
  // Each round mounts items that were not there in the round before.
  for (let round = 0; round < 3; round++) {
    const cells = views(views(list).at(-1)!)
    let top = 0
    for (const item of cells) {
      // Items that are not mounted leave one empty view of their total height.
      const spacer = (item.props.style as { height?: number } | undefined)?.height
      if (spacer === undefined) await layout(item, top, cell)
      top += spacer ?? cell
    }
    await fireEvent(list, 'contentSizeChange', 390, Math.max(top, y + height))
    await fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: Math.max(top, y + height) }, layoutMeasurement: { width: 390, height } } })
    await settle(100)
  }
}
