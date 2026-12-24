import { act, fireEvent, screen } from '@testing-library/react-native'
import type { HomeFeed } from '@truyenoi/api/types'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { useState, type ReactElement } from 'react'
import { AccessibilityInfo, AppState, Dimensions, FlatList } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { HeroCarousel } from '@/story/HeroCarousel'
import { Rail, railCardWidth } from '@/story/Rail'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'
import { settle } from '../lists'
import { Wrapper } from '../ui/wrapper'
import home from '../../../../contracts/home.json'

const SCREEN = Dimensions.get('window').width
/** Slides are as wide as the screen without its side spaces. */
const SLIDE = SCREEN - 32
const STEP = railCardWidth(SCREEN) + 16
const END = 6 * STEP - 16 + 32 - SCREEN

const [story] = home.hero as HomeFeed['hero']
const stories = [1, 2, 3].map((n) => ({ ...story, id: `s${n}`, title: `Truyện ${n}` }))
const six = ['a', 'b', 'c', 'd', 'e', 'f']
const cards = (data = six) => <Rail data={data} keyOf={(x) => x} renderItem={(x) => <Text>{x}</Text>} />

const reducedMotion = jest.spyOn(Reanimated, 'useReducedMotion')
const moves = jest.spyOn(FlatList.prototype, 'scrollToOffset')
/** Where the list has moved itself since the last look. */
const places = () => {
  const seen = moves.mock.calls.map(([{ offset }]) => Math.round(offset))
  moves.mockClear()
  return seen
}
const at = (...offsets: number[]) => offsets.map(Math.round)
const show = (ui: ReactElement) => renderRouter({ _layout: () => <Stack />, index: () => <Wrapper>{ui}</Wrapper>, khac: () => null })
const list = () => {
  let node = screen.getAllByText(/^(Truyện 1|a)$/)[0]
  while (node.type !== 'RCTScrollView') node = node.parent!
  return node
}
const swipeTo = (x: number) => fireEvent(list(), 'momentumScrollEnd', { nativeEvent: { contentOffset: { x, y: 0 } } })
const appState = (state: 'active' | 'inactive' | 'background') => act(async () => {
  for (const [, handler] of jest.mocked(AppState.addEventListener).mock.calls) handler(state)
})

beforeEach(() => { jest.clearAllMocks(); reducedMotion.mockReturnValue(false) })

describe('carousel: 4,5 giây đổi; rail: 6 giây; chạm thì dừng 8 giây; giảm chuyển động hoặc app ở nền thì đứng yên', () => {
  it('carousel 4,5 giây, hết thì về đầu', async () => {
    await show(<HeroCarousel stories={stories} />)
    await settle(4499)
    expect(places()).toEqual([])
    await settle(1)
    expect(places()).toEqual(at(SLIDE))
    await settle(9000)
    expect(places()).toEqual(at(2 * SLIDE, 0))
  })

  it('rail 6 giây, chỗ cuối là hết dải chứ không trượt quá, rồi về đầu', async () => {
    await show(cards())
    await settle(5999)
    expect(places()).toEqual([])
    await settle(1)
    expect(places()).toEqual(at(STEP))
    await settle(24_000)
    expect(places()).toEqual(at(2 * STEP, 3 * STEP, END, 0))
  })

  it('một truyện, hoặc dải vừa màn hình: không có gì để đổi', async () => {
    await show(<><HeroCarousel stories={stories.slice(0, 1)} />{cards(['a', 'b'])}</>)
    await settle(30_000)
    expect(places()).toEqual([])
  })

  it('chạm: dừng 8 giây tính từ lúc nhấc tay, rồi chạy tiếp như cũ', async () => {
    await show(<HeroCarousel stories={stories} />)
    await settle(4000)
    await fireEvent(list(), 'touchStart')
    await settle(3000)
    await fireEvent(list(), 'touchEnd')
    await settle(7999)
    expect(places()).toEqual([])
    await settle(1)
    expect(places()).toEqual(at(SLIDE))
    await settle(4500)
    expect(places()).toEqual(at(2 * SLIDE))
  })

  it('vuốt sang chỗ khác: đi tiếp từ chỗ đó, sau 8 giây', async () => {
    await show(cards())
    await swipeTo(2 * STEP)
    await settle(7999)
    expect(places()).toEqual([])
    await settle(1)
    expect(places()).toEqual(at(3 * STEP))
    await swipeTo(END)
    await settle(8000)
    expect(places()).toEqual(at(0))
  })

  it('tự trượt xong thì máy cũng báo "đã dừng": không coi là người dùng chạm', async () => {
    await show(cards())
    await settle(6000)
    await swipeTo(STEP)
    await settle(6000)
    expect(places()).toEqual(at(STEP, 2 * STEP))
  })

  it('máy xin giảm chuyển động: đứng yên', async () => {
    reducedMotion.mockReturnValue(true)
    await show(<><HeroCarousel stories={stories} />{cards()}</>)
    await settle(60_000)
    expect(places()).toEqual([])
  })

  it('app ở nền: đứng yên; trở lại thì chờ đủ một lượt', async () => {
    await show(<HeroCarousel stories={stories} />)
    await settle(4000)
    await appState('background')
    await settle(60_000)
    expect(places()).toEqual([])
    await appState('active')
    await settle(4499)
    expect(places()).toEqual([])
    await settle(1)
    expect(places()).toEqual(at(SLIDE))
  })
})

it('màn khác mở lên trên: đứng yên; quay lại thì chạy tiếp', async () => {
  await show(<HeroCarousel stories={stories} />)
  await act(async () => router.push('/khac'))
  await settle(60_000)
  expect(places()).toEqual([])
  await act(async () => router.back())
  await settle(4500)
  expect(places()).toEqual(at(SLIDE))
})

it('trình đọc màn hình đang bật, hoặc bật giữa chừng: đứng yên', async () => {
  jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValueOnce(true)
  await show(<HeroCarousel stories={stories} />)
  await settle(60_000)
  expect(places()).toEqual([])

  const heard = (on: boolean) => act(async () => {
    for (const [event, handler] of jest.mocked(AccessibilityInfo.addEventListener).mock.calls as unknown as [string, (on: boolean) => void][])
      if (event === 'screenReaderChanged') handler(on)
  })
  await heard(false)
  await settle(4500)
  expect(places()).toEqual(at(SLIDE))
  await heard(true)
  await settle(60_000)
  expect(places()).toEqual([])
})

it('gỡ khỏi màn: không còn đồng hồ nào chạy', async () => {
  await show(<HeroCarousel stories={stories} />)
  await screen.unmount()
  jest.runOnlyPendingTimers()
  expect(jest.getTimerCount()).toBe(0)
  expect(places()).toEqual([])
})

it('tải lại còn ít mục hơn: không trượt tới chỗ đã mất', async () => {
  function Shrinking() {
    const [data, setData] = useState(six)
    return <>{cards(data)}<Button onPress={() => setData(['a', 'b'])}>Bớt</Button></>
  }
  await show(<Shrinking />)
  await settle(18_000)
  places()
  await fireEvent.press(screen.getByRole('button', { name: 'Bớt' }))
  expect(places()).toEqual([0])
  await settle(30_000)
  expect(places()).toEqual([])
})
