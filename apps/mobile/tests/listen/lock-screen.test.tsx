import { hold, json } from '../server'
import { act, screen } from '@testing-library/react-native'
import { settle } from '../lists'
import { refused } from '../reader/screen'
import { button, press } from '../story/screen'
import { phone, STEP } from './native-audio'
import { asked, at, AUDIO, audio, doze, file, heard, LAST, list, listen, places, platform, play, run, serveAudio, shown, timer } from './screen'

const FAILED = 'Không phát được audio'
/** Listens to chapter `n` to its end, while the next one is on its way; the answer brings that. */
async function outrun(n: number) {
  serveAudio()
  const answer = hold(AUDIO(n + 1))
  await listen(at(n))
  await press('Phát')
  await run(101_000)
  expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
  return () => answer(json(audio(n + 1)))
}
/** A key of the lock screen, a headset or a car. */
const key = async (name: 'pressPlay' | 'pressBack' | 'pressPrevious' | 'pressStop') => { await act(async () => list()[name]()); await run() }
/** An event that was sent before what JavaScript did last. */
const late = async (event: object) => { await act(async () => (list() as unknown as { send(event: object): void }).send(event)); await run() }
const silent = () => { expect(heard()).toEqual([]); expect(button('Phát')).toBeOnTheScreen(); expect(screen.queryByText('Đang tải…')).toBeNull() }
const sounds = (n: number, sec: number) => { expect(heard()).toEqual([[file(n), sec]]); expect(button('Tạm dừng')).toBeOnTheScreen(); expect(screen.getByText(`00:${sec}`)).toBeOnTheScreen() }

describe('Android: máy phát lại sau khi app coi là đã xong', () => {
  beforeEach(() => platform('android'))

  it('Hết chương, rồi Phát ở màn khóa: app theo, lưu chỗ, xếp chương sau', async () => {
    await play(1)
    await timer('Hết chương')
    await run(101_000)
    silent()
    await key('pressPlay')
    await run(30_000)
    sounds(1, 30)
    expect(list().sources).toEqual([file(1), file(2)])
    await press('Tạm dừng')
    expect(places().at(-1)).toEqual([1, 30])
    silent()
  })

  it('Hết chương, rồi Phát và Tạm dừng ở màn khóa lúc app ngủ: khi thức app ở đúng chỗ đó và lưu nó', async () => {
    await play(1)
    await timer('Hết chương')
    await run(101_000)
    silent()
    phone.asleep = true
    list().pressPlay()
    for (let ms = 0; ms < 30_000; ms += STEP) list().tick(STEP)
    list().pause()
    await doze(0)
    silent()
    expect(screen.getByText('00:30')).toBeOnTheScreen()
    expect(places().at(-1)).toEqual([1, 30])
    await press('Phát')
    await run(2000)
    sounds(1, 32)
  })

  it('hết chương cuối, Phát ở màn khóa, rồi hẹn 15 phút: vẫn dừng đúng giờ', async () => {
    phone.length = 2000
    await play(LAST, { viewer: { listenChapter: LAST, listenPositionSec: 1990 } })
    await run(12_000)
    silent()
    await key('pressPlay')
    await run(1000)
    await timer("15'")
    await doze(16 * 60_000)
    silent()
    button('Hẹn giờ: Tắt')
  })

  it('lỗi giữa chương, Phát ở màn khóa: hết báo lỗi, đúng chỗ', async () => {
    await play(1)
    await run(25_000)
    await act(async () => list().fail())
    await run()
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    await key('pressPlay')
    await run(2000)
    sounds(1, 27)
    expect(screen.queryByText(FAILED)).toBeNull()
  })

  it('lỗi trước khi tới chỗ đã lưu, Phát ở màn khóa: phát từ chỗ đó', async () => {
    phone.broken.add(file(1))
    await play(1, { viewer: { listenChapter: 1, listenPositionSec: 30 } })
    await run(1000)
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    phone.broken.clear()
    await key('pressPlay')
    await run(2000)
    sounds(1, 32)
  })

  it('lỗi giữa chương, Phát ở màn khóa nhưng tệp chưa tới khi hết giờ hẹn: tệp tới sau không phát', async () => {
    phone.length = 2000
    await play(1)
    await timer("15'")
    await run(25_000)
    phone.slow.add(file(1))
    await act(async () => list().fail())
    await run()
    await key('pressPlay')
    // Nothing sounds meanwhile, so the phone has nothing to say.
    await settle(15 * 60_000)
    button('Hẹn giờ: Tắt')
    phone.slow.clear()
    await run(2000)
    expect(heard()).toEqual([])
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
  })

  it('Thử lại hỏng trong khi máy đã phát lại: không báo lỗi', async () => {
    await play(1)
    await run(25_000)
    await act(async () => list().fail())
    await run()
    const answer = hold(AUDIO(1))
    await press('Thử lại')
    await key('pressPlay')
    await run(1000)
    answer(refused(500)())
    await run(1000)
    sounds(1, 27)
    expect(screen.queryByText(FAILED)).toBeNull()
  })

  it('lùi 15 giây ở màn khóa sau khi hết: app theo, rồi lại hết', async () => {
    await play(LAST)
    await run(101_000)
    silent()
    await key('pressBack')
    await run(5000)
    expect(heard()).toEqual([[file(LAST), 90]])
    expect(screen.getByText('01:30')).toBeOnTheScreen()
    await run(12_000)
    silent()
    expect(places().at(-1)).toEqual([LAST, 0])
  })
})

it('iOS: hết chương cuối, máy còn nói đang phát khi hàng đợi đã trống: không mở lại', async () => {
  await play(LAST)
  await run(101_000)
  jest.spyOn(list(), 'playing', 'get').mockReturnValue(true)
  await late({ playing: true, isBuffering: false, isLoaded: false })
  silent()
  await run(16_000)
  silent()
  expect(screen.queryByText(FAILED)).toBeNull()
})

it('iOS: tệp tới sau khi đã báo lỗi, Phát ở màn khóa: hết báo lỗi', async () => {
  phone.slow.add(file(1))
  await play(1)
  await run(16_000)
  phone.slow.clear()
  await run(1000)
  // Its arrival alone changes nothing.
  silent()
  expect(screen.getByText(FAILED)).toBeOnTheScreen()
  await key('pressPlay')
  await run(20_000)
  sounds(1, 20)
  expect(screen.queryByText(FAILED)).toBeNull()
})

describe.each(['ios', 'android'] as const)('%s: tin tới muộn', (os) => {
  beforeEach(() => platform(os))

  it('đang phát, gửi trước khi hết: không mở lại', async () => {
    await play(LAST)
    await run(101_000)
    await late({ playing: true, isBuffering: false, isLoaded: true, currentTime: 99 })
    silent()
    expect(places().at(-1)).toEqual([LAST, 0])
  })

  it('đang phát, gửi trước khi báo lỗi: không mở lại', async () => {
    await play(1)
    await run(25_000)
    await act(async () => list().fail())
    await run(16_000)
    await late({ playing: true, isBuffering: false, isLoaded: true })
    silent()
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
  })

  it('chương cũ đang phát, tới sau khi đã sang chương mới: không quay về', async () => {
    await play(1)
    await run(105_000)
    const before = places()
    await late({ currentIndex: 0, playing: true, isBuffering: false, isLoaded: true, currentTime: 99 })
    shown(2)
    expect(places()).toEqual(before)
  })

  it('lỗi của chương cũ, tới sau khi đã sang chương mới: không quay về, không báo lỗi', async () => {
    await play(1)
    await run(105_000)
    await late({ currentIndex: 0, playing: false, isBuffering: false, isLoaded: false, error: { message: 'Source error', code: 2004 } })
    shown(2)
    expect(screen.queryByText(FAILED)).toBeNull()
    expect(heard()).toHaveLength(1)
  })

  it('hết chương cũ, tới sau khi đã sang chương mới: chương mới vẫn phát', async () => {
    const arrive = await outrun(LAST - 1)
    phone.slow.add(file(LAST))
    arrive()
    await run()
    shown(LAST)
    await late({ currentIndex: 0, playing: false, didJustFinish: true, isLoaded: true })
    expect(button('Tạm dừng')).toBeOnTheScreen()
    expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
    phone.slow.clear()
    await run(20_000)
    sounds(LAST, 20)
  })
})

describe.each([true, false])('iOS: chương tới muộn rồi hết, tệp rời hàng đợi trước tin báo hết: %s', (first) => {
  beforeEach(() => { phone.emptyFirst = first })

  it('là chương cuối: dừng, lưu 0, bấm Phát thì nghe lại', async () => {
    const arrive = await outrun(LAST - 1)
    arrive()
    await run(105_000)
    silent()
    expect(places().at(-1)).toEqual([LAST, 0])
    await press('Phát')
    await run(20_000)
    sounds(LAST, 20)
  })

  it('Hết chương: dừng, tự tắt hẹn', async () => {
    const arrive = await outrun(1)
    arrive()
    await run(2000)
    await timer('Hết chương')
    await run(105_000)
    silent()
    button('Hẹn giờ: Tắt')
    expect(places().at(-1)).toEqual([2, 0])
  })
})

describe('Android: phím của tai nghe và xe', () => {
  beforeEach(() => platform('android'))

  it('phím chương trước: app theo về chương đó, Hết chương dừng ở cuối nó', async () => {
    await play(1)
    await run(101_000)
    shown(2)
    await key('pressPrevious')
    await run(20_000)
    shown(1)
    sounds(1, 20)
    await press('Tạm dừng')
    expect(places().at(-1)).toEqual([1, 20])
    await press('Phát')
    await timer('Hết chương')
    await run(90_000)
    silent()
    shown(1)
    expect(asked()).toEqual([1, 2, 3])
  })

  it('phím chương trước, tệp của chương đó hỏng: app theo về chương đó và báo lỗi, Thử lại được', async () => {
    await play(1)
    await run(101_000)
    shown(2)
    phone.broken.add(file(1))
    await key('pressPrevious')
    await run(1000)
    shown(1)
    silent()
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    phone.broken.clear()
    await press('Thử lại')
    await run(20_000)
    sounds(1, 20)
  })

  it('đang hẹn Hết chương thì phím chương trước cũng không phát qua chương sau', async () => {
    await play(1)
    await run(101_000)
    await timer('Hết chương')
    await key('pressPrevious')
    await run(110_000)
    silent()
    shown(1)
  })

  it.each([['mới mở', 1], ['vừa sang', 2]])('phím dừng khi chương %s còn đang tải: app nói đã dừng, Phát thì nghe được', async (_, n) => {
    phone.slow.add(file(n))
    await play(1)
    await run(n === 1 ? 2000 : 102_000)
    shown(n)
    expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
    await key('pressStop')
    silent()
    phone.slow.clear()
    await run(2000)
    silent()
    await press('Phát')
    await run(20_000)
    sounds(n, 20)
  })

  it('phím chương trước rồi phím dừng khi tệp của chương đó chưa về: app dừng ở chương đó, Phát thì nghe được', async () => {
    await play(1)
    await run(101_000)
    shown(2)
    phone.slow.add(file(1))
    await key('pressPrevious')
    await key('pressStop')
    await settle(60_000)
    shown(1)
    silent()
    phone.slow.clear()
    await press('Phát')
    await run(20_000)
    sounds(1, 20)
  })

  it('danh sách mới lên tiếng khi chưa bắt đầu tải: không phải phím dừng', async () => {
    phone.idleFirst = true
    phone.broken.add(file(1))
    await play(1)
    await run(1000)
    phone.broken.clear()
    // This opens a list and plays it at once.
    await press('Thử lại')
    await run(20_000)
    sounds(1, 20)
  })

  it('phím dừng: app nói đã dừng, lưu chỗ; Phát ở app hay ở tai nghe đều phát tiếp', async () => {
    await play(1)
    await run(20_000)
    await key('pressStop')
    silent()
    expect(places().at(-1)).toEqual([1, 20])
    await press('Phát')
    await run(2500)
    sounds(1, 22)
    await key('pressStop')
    await key('pressPlay')
    await run(2000)
    sounds(1, 24)
  })
})
