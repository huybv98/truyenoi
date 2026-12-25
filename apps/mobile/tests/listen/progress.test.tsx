import { count, json, on, requests } from '../server'
import { fireEvent, screen } from '@testing-library/react-native'
import { appState, settle } from '../lists'
import { PROGRESS, publish, saved, text } from '../reader/screen'
import { detail, link, PAGE, press, STORY } from '../story/screen'
import { phone } from './native-audio'
import { at, back, file, go, heard, LAST, list, listen, places, platform, play, run, serveAudio } from './screen'

describe.each(['ios', 'android'] as const)('%s', (os) => {
  beforeEach(() => platform(os))

  it('10 giây một lần, khi dừng, khi đổi chương, khi xuống nền', async () => {
    await play(1)
    await run(9500)
    expect(places()).toEqual([])
    await run(1500)
    expect(places()).toHaveLength(1)
    await run(10_000)
    expect(places()).toHaveLength(2)
    await run(4000)
    await press('Tạm dừng')
    expect(places().slice(2)).toEqual([[1, 25]])
    await run(60_000)
    expect(places()).toHaveLength(3)
    await press('Phát')
    await run(3000)
    await appState('background')
    expect(places().slice(3)).toEqual([[1, 28]])
    await run(1000)
    await go(at(3))
    expect(places().slice(4)).toEqual([[1, 29]])
  })

  it('tua: lùi, tới 15 giây, kéo thanh; không ra ngoài chương', async () => {
    await play(1)
    await run(5000)
    await press('Tới 15 giây')
    expect(heard()).toEqual([[file(1), 20]])
    await press('Lùi 15 giây')
    await press('Lùi 15 giây')
    expect(heard()).toEqual([[file(1), 0]])
    const slider = screen.getByLabelText('Tua audio')
    const move = async (event: string, value: number) => { await fireEvent(slider, `rNCSlider${event}`, { nativeEvent: { value } }); await settle() }
    await move('SlidingStart', 0)
    await move('ValueChange', 60)
    await run(1000)
    // The thumb stays under the finger, and the sound goes on where it was.
    expect(slider.props.value).toBe(60)
    expect(heard()).toEqual([[file(1), 1]])
    await move('SlidingComplete', 60)
    await run(1000)
    expect(heard()).toEqual([[file(1), 61]])
    await press('Tạm dừng')
    expect(places().at(-1)).toEqual([1, 61])
    // VoiceOver changes the value without a finger.
    await move('ValueChange', 80)
    expect(Math.round(list().time)).toBe(80)
  })

  it('tua trước khi tệp tải xong: phát từ chỗ đã tua', async () => {
    serveAudio()
    phone.slow.add(file(1))
    await listen(at(1))
    await press('Phát')
    await press('Tới 15 giây')
    expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
    phone.slow.clear()
    await run()
    await run(1000)
    expect(heard()).toEqual([[file(1), 16]])
    expect(screen.queryByText('Đang tải…')).toBeNull()
  })

  it('đọc một chương trong khi nghe chương khác: mỗi bên gửi chỗ của mình', async () => {
    await play(3)
    publish(...[1, 2, 3, 4].map((n) => text(n)))
    on(`${STORY}/comments`, () => json({ items: [], page: 1, pageSize: 20, total: 0, hasMore: false }))
    await run(8000)
    await go(`${PAGE}/chuong/1`)
    await run(4000)
    await back()
    await press('Tạm dừng')
    const sent = requests.filter(({ route }) => route === PROGRESS).map(({ body }) => body as { mode: string; n: number })
    expect(sent.filter(({ mode }) => mode === 'read').length).toBeGreaterThan(0)
    for (const { mode, n } of sent) expect([mode, n]).toEqual(mode === 'read' ? ['read', 1] : ['listen', 3])
    expect(places().at(-1)).toEqual([3, 12])
  })

  it('sang chương mới: trang truyện đang mở nói chương mới', async () => {
    serveAudio({ viewer: { listenChapter: 1, listenPositionSec: 0 } })
    await listen(`${PAGE}?mode=listen`)
    let now = 1
    on(PROGRESS, ({ body }) => { now = Math.max(now, (body as unknown as { n: number }).n); return saved() })
    on(STORY, () => json(detail({ hasAudio: true, chapterCount: LAST, viewer: { listenChapter: now, listenPositionSec: 0 } })))
    await go(at(1))
    await press('Phát')
    await back()
    expect(link('Nghe tiếp chương 1')).toBeOnTheScreen()
    await run(11_000)
    const before = count(STORY)
    await run(80_000)
    // Not with every place that is saved.
    expect(count(STORY)).toBe(before)
    await run(12_000)
    expect(link('Nghe tiếp chương 2')).toBeOnTheScreen()
  })
})

it('iOS: trong lúc máy còn đang tua thì màn và chỗ lưu là chỗ sẽ tới', async () => {
  await play(1)
  await run(30_000)
  let land = () => {}
  phone.far = new Promise((done) => { land = done })
  await press('Tới 15 giây')
  await run(1000)
  expect(heard()).toEqual([[file(1), 31]])
  expect(screen.getByText('00:45')).toBeOnTheScreen()
  await press('Tạm dừng')
  expect(places().at(-1)).toEqual([1, 45])
  land()
  await run()
  expect(Math.round(list().time)).toBe(45)
})
