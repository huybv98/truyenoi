import { json, on, pageOf, requests, stored, stories } from '../server'
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { renderRouter, type RenderRouterResult } from 'expo-router/testing-library'
import { ScrollView, StyleSheet, type ViewStyle } from 'react-native'
import { settle } from '../lists'

export const STORIES = 'GET /api/v1/stories'
const GENRES = [{ slug: 'tien-hiep', name: 'Tiên hiệp' }, { slug: 'kiem-hiep', name: 'Kiếm hiệp' }]

/** Opens the app at an address, signed in, on a server that has the stories `all`. */
export async function open(initialUrl: string, all: object[] = stories(3)): Promise<RenderRouterResult> {
  await stored('minhan')
  on('GET /api/v1/genres', () => json(GENRES))
  on(STORIES, pageOf(all))
  return start(initialUrl)
}
export async function start(initialUrl: string): Promise<RenderRouterResult> {
  const app = await renderRouter('./app', { initialUrl })
  await settle(100)
  return app
}
/** Until a question is asked after `ms`, and then until its answer is on the screen. */
export const answered = async (ms: number) => { await settle(ms); await settle(100) }

export const params = (url: string) => Object.fromEntries(new URL(url).searchParams)
/** The filters of each list request, in order; a page of 20 is not named. Counts (pageSize 1) are left out. */
export const asked = () => requests.filter((r) => r.route === STORIES).map((r) => params(r.url)).filter((q) => q.pageSize !== '1')

type Node = ReturnType<typeof screen.getByText>
const list = () => screen.getByTestId('explore')
export const busy = () => (list().props.accessibilityState as { busy: boolean }).busy
/** The numbers of the stories that are mounted. */
export const shown = () => within(list()).queryAllByText(/^Truyện \d+$/).map((title) => Number(title.children.join('').slice(7))).sort((a, b) => a - b)
/** How far below the first row a story lies. Rows with the same key would share one place and leave a gap. */
export function top(n: number): number {
  for (let node: Node | null = within(list()).getByText(`Truyện ${n}`); node; node = node.parent) {
    const style = StyleSheet.flatten(node.props.style as ViewStyle | undefined)
    if (style?.position === 'absolute' && typeof style.top === 'number') return style.top
  }
  throw new Error(`Truyện ${n} is in no row`)
}
export const button = (name: string | RegExp) => screen.getByRole('button', { name })
export const press = (name: string | RegExp) => fireEvent.press(button(name))
export const field = () => screen.getByLabelText('Tìm theo từ khóa')
export const type = (text: string) => fireEvent.changeText(field(), text)

export async function scroll(y: number): Promise<void> {
  await fireEvent(list(), 'scrollBeginDrag')
  await fireEvent.scroll(list(), { nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 400, height: 9000 }, layoutMeasurement: { width: 400, height: 900 } } })
  await settle(200)
}
export const pull = () => act(async () => { (list().props.refreshControl as { props: { onRefresh(): void } }).props.onRefresh() })
/** Counts from now on how often a list was sent to its top. */
export function scrolls() {
  const { calls } = jest.mocked(ScrollView.prototype.scrollTo).mock
  const before = calls.length
  return () => calls.length - before
}
