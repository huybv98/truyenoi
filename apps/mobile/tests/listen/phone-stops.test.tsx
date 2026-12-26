import { hold, json, on } from '../server'
import { act, screen } from '@testing-library/react-native'
import { button, press } from '../story/screen'
import { phone } from './native-audio'
import { at, AUDIO, audio, file, go, heard, LAST, list, listen, live, places, platform, play, run, serveAudio, shown } from './screen'

describe.each(['ios', 'android'] as const)('%s', (os) => {
  beforeEach(() => platform(os))

  it('cuộc gọi, rút tai nghe, nút ở màn khóa: nút theo máy, chỗ nghe được lưu', async () => {
    await play(1)
    await run(5000)
    await act(async () => list().pause())
    await run()
    expect(button('Phát')).toBeOnTheScreen()
    expect(places()).toEqual([[1, 5]])
    await act(async () => list().play())
    await run(1000)
    expect(button('Tạm dừng')).toBeOnTheScreen()
    expect(heard()).toEqual([[file(1), 6]])
  })

  it('mạng chậm giữa chương: nói đang tải, không phải dừng, không phải lỗi', async () => {
    await play(1)
    await run(5000)
    phone.slow.add(file(1))
    await act(async () => list().stall())
    await run(5000)
    expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
    expect(button('Tạm dừng')).toBeOnTheScreen()
    await press('Tạm dừng')
    expect(button('Phát')).toBeOnTheScreen()
    phone.slow.clear()
    await run(1000)
    expect(heard()).toEqual([])
    await press('Phát')
    await run(1000)
    expect(heard()).toEqual([[file(1), 6]])
  })

  it('bấm Phát khi mạng vẫn chậm: nói đang tải, và dừng lại được', async () => {
    await play(1)
    await run(5000)
    phone.slow.add(file(1))
    await act(async () => list().stall())
    await press('Tạm dừng')
    await press('Phát')
    expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
    await press('Tạm dừng')
    expect(screen.queryByText('Đang tải…')).toBeNull()
    await press('Phát')
    phone.slow.clear()
    await run(1000)
    expect(heard()).toEqual([[file(1), 6]])
    expect(screen.queryByText('Đang tải…')).toBeNull()
    expect(button('Tạm dừng')).toBeOnTheScreen()
  })

  it('tệp hỏng: báo lỗi, không còn tiếng; Thử lại lấy địa chỉ mới, danh sách mới, đúng chỗ cũ', async () => {
    serveAudio({ viewer: { listenChapter: 1, listenPositionSec: 30 } })
    phone.broken.add(file(1))
    await listen(at(1))
    await press('Phát')
    await run(16_000)
    expect(screen.getByText('Không phát được audio')).toBeOnTheScreen()
    expect(screen.queryByText('Đang tải…')).toBeNull()
    expect(button('Phát')).toBeOnTheScreen()
    on(AUDIO(1), () => json(audio(1, { url: file(11) })))
    await press('Thử lại')
    await run(2000)
    expect(heard()).toEqual([[file(11), 32]])
    expect(live()).toHaveLength(1)
    expect(screen.queryByText('Không phát được audio')).toBeNull()
  })

  it.each(['Tạm dừng', 'Đóng trình phát'])('bấm Thử lại rồi "%s" trước khi có trả lời: không phát nữa', async (name) => {
    phone.broken.add(file(1))
    await play(1)
    await go('/toi')
    await run(16_000)
    const answer = hold(AUDIO(1))
    await press('Thử lại')
    await press(name)
    answer(json(audio(1, { url: file(11) })))
    await run(2000)
    expect(heard()).toEqual([])
    expect(phone.lists.filter(({ sources }) => sources[0] === file(11))).toEqual([])
  })

  it('lỗi giữa chương: chỗ nghe không mất', async () => {
    await play(1)
    await run(25_000)
    await act(async () => list().fail())
    await run(16_000)
    expect(screen.getByText('Không phát được audio')).toBeOnTheScreen()
    expect(places().at(-1)).toEqual([1, 25])
    phone.slow.clear()
    await press('Thử lại')
    await run(1000)
    expect(heard()).toEqual([[file(1), 26]])
  })
})

it('iOS: tệp chưa vào sau 15 giây là lỗi; vào chậm mà vẫn vào thì không', async () => {
  serveAudio()
  phone.slow.add(file(1))
  await listen(at(1))
  await press('Phát')
  await run(14_000)
  expect(screen.queryByText('Không phát được audio')).toBeNull()
  // Its head is here, and the rest is not.
  list().known = true
  await run(14_000)
  expect(screen.queryByText('Không phát được audio')).toBeNull()
  phone.slow.clear()
  await run()
  await act(async () => list().stall())
  phone.slow.add(file(1))
  await run(30_000)
  expect(screen.queryByText('Không phát được audio')).toBeNull()
  expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
})

it('iOS: tệp biết dài bao nhiêu mà mãi không phát được cũng là lỗi', async () => {
  serveAudio()
  phone.slow.add(file(1))
  await listen(at(1))
  await press('Phát')
  list().known = true
  await run(61_000)
  expect(screen.getByText('Không phát được audio')).toBeOnTheScreen()
  expect(button('Phát')).toBeOnTheScreen()
})

it('iOS: tệp rời hàng đợi trước khi báo hết', async () => {
  phone.emptyFirst = true
  await play(LAST)
  await run(101_000)
  expect(places().at(-1)).toEqual([LAST, 0])
  expect(button('Phát')).toBeOnTheScreen()
  expect(screen.queryByText('Đang tải…')).toBeNull()
})

it('Android: đang có cuộc gọi thì bấm Phát không làm gì, nút vẫn là Phát', async () => {
  platform('android')
  serveAudio()
  await listen(at(1))
  phone.busy = true
  await press('Phát')
  await run(1000)
  expect(heard()).toEqual([])
  expect(button('Phát')).toBeOnTheScreen()
  phone.busy = false
  await press('Phát')
  await run(1000)
  expect(heard()).toHaveLength(1)
})

it('iOS: tệp hỏng trong lúc dừng, máy không nói gì: bấm Phát thì sau 15 giây báo lỗi', async () => {
  await play(1)
  await run(5000)
  await press('Tạm dừng')
  await act(async () => list().fail())
  await press('Phát')
  expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
  await run(16_000)
  expect(screen.getByText('Không phát được audio')).toBeOnTheScreen()
  expect(button('Phát')).toBeOnTheScreen()
})

it('Android: tệp chương sau hỏng từ lúc tải trước, máy báo sang chương rồi mới báo lỗi: có báo lỗi, Thử lại phát chương đó', async () => {
  platform('android')
  await play(1)
  phone.broken.add(file(2))
  await run(101_000)
  shown(2)
  expect(screen.getByText('Không phát được audio')).toBeOnTheScreen()
  expect(button('Phát')).toBeOnTheScreen()
  phone.broken.clear()
  await press('Thử lại')
  await run(2000)
  expect(heard()).toEqual([[file(2), 2]])
  expect(screen.queryByText('Không phát được audio')).toBeNull()
})
