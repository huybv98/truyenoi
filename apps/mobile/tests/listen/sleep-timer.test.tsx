import { act, screen } from '@testing-library/react-native'
import { appState, settle } from '../lists'
import { button, press } from '../story/screen'
import { phone } from './native-audio'
import { asked, doze, file, heard, list, places, platform, play, run, shown, timer } from './screen'

// Many minutes go by in half seconds: one test takes 7 s alone and 14 s beside other files.
jest.setTimeout(120_000)

describe.each(['ios', 'android'] as const)('%s', (os) => {
  beforeEach(() => platform(os))

  it('Hết chương: gỡ chương đã xếp, dừng ở cuối chương, tự tắt hẹn; không hỏi lại chương sau', async () => {
    await play(1)
    await run(5000)
    expect(list().sources).toHaveLength(2)
    await timer('Hết chương')
    expect(list().sources).toEqual([file(1)])
    expect(heard()).toEqual([[file(1), 5]])
    // Changing one's mind puts it back.
    await timer('Tắt')
    await run(500)
    expect(list().sources).toEqual([file(1), file(2)])
    await timer('Hết chương')
    await run(100_000)
    expect(heard()).toEqual([])
    shown(1)
    expect(places().at(-1)).toEqual([1, 0])
    expect(button('Hẹn giờ: Tắt')).toBeOnTheScreen()
    expect(screen.queryByText(/^Không/)).toBeNull()
    expect(asked()).toEqual([1, 2])
  })

  it('Hết chương, chọn khi máy vừa tự sang chương sau: chương đang phát không bị gỡ', async () => {
    await play(1)
    await run(99_500)
    await timer("60'")
    // The phone is ahead of JavaScript.
    phone.asleep = true
    list().tick(1000)
    await press('Hẹn giờ: 60\'')
    phone.asleep = false
    await run(1000)
    expect(heard()[0][0]).toBe(file(2))
    shown(2)
    await run(100_000)
    expect(heard()).toEqual([])
    expect(places().at(-1)).toEqual([2, 0])
  })

  it('15 phút: dừng ở lần cập nhật đầu tiên sau mốc, dù JavaScript bị hoãn', async () => {
    phone.length = 5000
    await play(1)
    await timer("15'")
    await appState('background')
    await run(14 * 60_000)
    expect(heard()).toHaveLength(1)
    await doze(2 * 60_000)
    expect(heard()).toEqual([])
    expect(button('Hẹn giờ: Tắt')).toBeOnTheScreen()
    expect(button('Phát')).toBeOnTheScreen()
    expect(places().at(-1)![1]).toBeGreaterThanOrEqual(14 * 60)
  })

  it('tính cả lúc dừng: hết giờ khi đang dừng thì tự tắt, không phát; sau đó bấm Phát vẫn phát', async () => {
    await play(1)
    await timer("15'")
    await run(2000)
    await press('Tạm dừng')
    await run(15 * 60_000)
    expect(button('Hẹn giờ: Tắt')).toBeOnTheScreen()
    expect(heard()).toEqual([])
    await press('Phát')
    await run(1000)
    expect(heard()).toHaveLength(1)
  })

  it('hết giờ trong lúc app ở nền và đang dừng: máy tự phát lại sau cuộc gọi thì dừng ngay', async () => {
    await play(1)
    await timer("15'")
    await run(2000)
    await act(async () => list().pause())
    await run()
    await appState('background')
    jest.setSystemTime(Date.now() + 20 * 60_000)
    await act(async () => list().play())
    await settle()
    expect(heard()).toEqual([])
    expect(button('Hẹn giờ: Tắt')).toBeOnTheScreen()
  })

  it('hết giờ khi app ở nền không có cập nhật nào: quay lại app là thấy đã tắt', async () => {
    await play(1)
    await timer("15'")
    await press('Tạm dừng')
    await appState('background')
    jest.setSystemTime(Date.now() + 20 * 60_000)
    await appState('active')
    expect(button('Hẹn giờ: Tắt')).toBeOnTheScreen()
    expect(heard()).toEqual([])
  })

  it('hẹn phút đi qua chương sau', async () => {
    phone.length = 600
    await play(1)
    await timer("15'")
    await run(10 * 60_000 + 1000)
    shown(2)
    expect(button("Hẹn giờ: 15'")).toBeOnTheScreen()
    await run(5 * 60_000)
    expect(heard()).toEqual([])
  })
})
