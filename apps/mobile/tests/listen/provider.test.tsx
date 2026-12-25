import { hold, json, on, stored } from '../server'
import { act, screen } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import { onSignOut, signOut } from '@/api/auth'
import { useRoom } from '@/listen/room'
import { depth } from '../depth'
import { appState, settle } from '../lists'
import { reads, refused } from '../reader/screen'
import { button, detail, PAGE, press, STORY } from '../story/screen'
import { phone } from './native-audio'
import { asked, at, AUDIO, audio, back, doze, file, go, heard, LAST, list, listen, live, places, platform, play, player, run, serveAudio, shown, timer } from './screen'

describe.each(['ios', 'android'] as const)('%s', (os) => {
  beforeEach(() => platform(os))

  describe('mở màn nghe', () => {
    it('nạp chương nhưng chưa có tiếng; bấm Phát thì phát, kèm điều khiển ở màn khóa', async () => {
      await listen('/toi')
      serveAudio()
      await go(at(1))
      shown(1)
      expect(screen.getByText('Giọng đọc: Lam An')).toBeOnTheScreen()
      await run(3000)
      expect(heard()).toEqual([])
      expect(list().lock).toBeNull()
      expect(phone.mode).toEqual({ shouldPlayInBackground: true, playsInSilentMode: true, interruptionMode: 'doNotMix' })

      await press('Phát')
      await run(3000)
      expect(heard()).toEqual([[file(1), 3]])
      expect(button('Tạm dừng')).toBeOnTheScreen()
      expect(screen.getByText('00:03')).toBeOnTheScreen()
      expect(list().lock).toEqual({
        metadata: { title: 'Chương 1: Tên 1', artist: 'Mưa hạ', albumTitle: 'Truyện Ơi', artworkUrl: expect.stringContaining('http') },
        options: { showSeekBackward: true, seekBackwardIntervalSeconds: 15, showNextTrack: true },
      })
      // The chapter itself counts a read.
      expect(reads()).toEqual([])
    })

    it('mở ở chỗ đã lưu của đúng chương này; chương khác thì từ đầu', async () => {
      serveAudio({ viewer: { listenChapter: 2, listenPositionSec: 42 } })
      await listen(at(2))
      expect(screen.getByText('00:42')).toBeOnTheScreen()
      await press('Phát')
      await run(2000)
      expect(heard()).toEqual([[file(2), 44]])
      await go(at(1))
      await press('Phát')
      await run(2000)
      expect(heard()).toEqual([[file(1), 2]])
    })

    it('chỗ lưu ở web sau khi app đã tải truyện: hỏi lại rồi mới mở', async () => {
      serveAudio({ viewer: { listenChapter: 2, listenPositionSec: 10 } })
      await listen(PAGE)
      await settle(5000)
      on(STORY, () => json(detail({ hasAudio: true, chapterCount: LAST, viewer: { listenChapter: 2, listenPositionSec: 70 } })))
      await go(at(2))
      await press('Phát')
      await run()
      expect(heard()).toEqual([[file(2), 70]])
    })

    describe('chưa hỏi được chỗ đã lưu', () => {
      /** The app has the story with an older place; the server now knows a later one, but does not say so yet. */
      const openLate = async () => {
        serveAudio({ viewer: { listenChapter: 2, listenPositionSec: 10 } })
        await listen(PAGE)
        await settle(5000)
      }
      const later = () => json(detail({ hasAudio: true, chapterCount: LAST, viewer: { listenChapter: 2, listenPositionSec: 70 } }))

      it('máy chủ trả lời sau 10 giây: chờ, rồi mở đúng chỗ', async () => {
        await openLate()
        const answer = hold(STORY)
        await go(at(2))
        await run(10_000)
        expect(screen.getByLabelText('Đang tải')).toBeOnTheScreen()
        expect(live()).toEqual([])
        answer(later())
        await run()
        expect(screen.getByText('01:10')).toBeOnTheScreen()
        expect(places()).toEqual([])
      })

      it('máy chủ lỗi: báo lỗi, không phát; Thử lại thì mở đúng chỗ', async () => {
        await openLate()
        on(STORY, refused(500))
        await go(at(2))
        await run(10_000)
        expect(screen.getByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toBeOnTheScreen()
        expect(live()).toEqual([])
        on(STORY, later)
        await press('Thử lại')
        await run(100)
        expect(screen.getByText('01:10')).toBeOnTheScreen()
        expect(places()).toEqual([])
      })

      it('chương đang có trong trình phát thì mở ngay', async () => {
        await play(1)
        await run(10_000)
        await go('/toi')
        on(STORY, refused(500))
        await go(at(1))
        expect(screen.getByText('00:10')).toBeOnTheScreen()
        expect(heard()).toEqual([[file(1), 10]])
      })
    })

    it('mở lại chương đang phát: không nạp lại, không tua', async () => {
      await play(1)
      await run(10_000)
      const before = list()
      await go(PAGE)
      await run(5000)
      await go(at(1))
      expect(list()).toBe(before)
      await run(1000)
      expect(heard()).toEqual([[file(1), 16]])
      expect(button('Tạm dừng')).toBeOnTheScreen()
      expect(asked().filter((n) => n === 1)).toEqual([1])
    })

    it('chỉ mở xem rồi đi: không lưu gì', async () => {
      serveAudio()
      await listen(PAGE)
      await go(at(2))
      await run(3000)
      await back()
      await appState('background')
      await settle(60_000)
      expect(places()).toEqual([])
    })

    it('truyện 18+ khi tắt hiện 18+: không hỏi audio, cũng không xếp chương nào', async () => {
      serveAudio({ adult: true })
      await listen(at(1))
      await run(60_000)
      expect(asked()).toEqual([])
      expect(phone.lists).toEqual([])
      expect(screen.queryByRole('button', { name: 'Phát' })).toBeNull()
    })

    it('chương không có audio: không tìm thấy; bị giới hạn: nói chờ và không hỏi lại', async () => {
      serveAudio()
      on(AUDIO(2), refused(404))
      on(AUDIO(3), refused(429))
      await listen(at(2))
      expect(screen.getByText(/Không tìm thấy/)).toBeOnTheScreen()
      await go(at(3))
      await settle(60_000)
      expect(screen.getByRole('header', { name: /nhanh/ })).toBeOnTheScreen()
      expect(asked()).toEqual([2, 3])
      expect(phone.lists).toEqual([])
    })

    it('mất mạng: báo lỗi, Thử lại thì mở', async () => {
      serveAudio()
      on(AUDIO(1), refused(400))
      await listen(at(1))
      on(AUDIO(1), () => json(audio(1)))
      await press('Thử lại')
      await run()
      expect(button('Phát')).toBeOnTheScreen()
    })
  })

  describe('sang chương', () => {
    it('chương sau xếp sẵn một lần ngay khi phát; hết chương thì now là chương sau và chương cũ được lưu trước', async () => {
      const app = await play(1)
      await run(1000)
      expect(list().sources).toEqual([file(1), file(2)])
      await run(95_000)
      expect(asked()).toEqual([1, 2])
      const before = places().length
      await run(6000)
      shown(2)
      expect(heard()).toEqual([[file(2), 2]])
      expect(places().slice(before)).toEqual([[1, 0], [2, 0]])
      expect(list().lock?.metadata?.title).toBe('Chương 2: Tên 2')
      // The screen follows, and going back leaves it at once.
      expect(screen).toHavePathname(at(2))
      expect(depth(app)).toBe(0)
      expect(asked()).toEqual([1, 2, 3])
      expect(list().sources).toEqual([1, 2, 3].map(file))
      expect(reads()).toEqual([])
    })

    it('ở nền, JavaScript ngủ qua hai lần đổi chương: tiếng không ngắt, không lặp, chỗ lưu đúng chương', async () => {
      await play(1)
      await run(1000)
      await appState('background')
      await doze(100_000)
      expect(heard()).toEqual([[file(2), 1]])
      expect(places().slice(-2)).toEqual([[1, 0], [2, 0]])
      await run(2000)
      await doze(100_000)
      expect(heard()).toEqual([[file(3), 3]])
      expect(places().slice(-2)).toEqual([[2, 0], [3, 0]])
      await appState('active')
      shown(3)
      expect(asked()).toEqual([1, 2, 3, 4])
      expect(phone.lists).toHaveLength(1)
    })

    it('nút chương sau ở màn khóa: phát tiếp, chương cũ lưu ở chỗ đang nghe', async () => {
      await play(1)
      await run(30_000)
      const before = places().length
      await act(async () => list().next())
      await run(1000)
      expect(heard()).toEqual([[file(2), 1]])
      expect(places().slice(before)).toEqual([[1, 30], [2, 0]])
      shown(2)
    })

    it('hết chương cuối: dừng, lưu 0, không lỗi; bấm Phát thì nghe lại từ đầu', async () => {
      await play(LAST)
      await timer("60'")
      await run(101_000)
      expect(heard()).toEqual([])
      expect(places().at(-1)).toEqual([LAST, 0])
      expect(button('Phát')).toBeOnTheScreen()
      expect(button('Hẹn giờ: Tắt')).toBeOnTheScreen()
      expect(screen.queryByText(/^Không/)).toBeNull()
      await run(5000)
      await press('Phát')
      await run(2000)
      expect(heard()).toEqual([[file(LAST), 2]])
    })

    it('tốc độ giữ nguyên khi sang chương, và ở danh sách mới', async () => {
      await play(1)
      await press('Tốc độ 1x')
      await press('Tốc độ 1.25x')
      await run(70_000)
      shown(2)
      expect(list().rate).toBe(1.5)
      expect(button('Tốc độ 1.5x')).toBeOnTheScreen()
      await press('Chương sau')
      await run()
      await press('Phát')
      await run(2000)
      expect(heard()).toEqual([[file(3), 3]])
      expect(list().rate).toBe(1.5)
    })

    it('Chương trước, Chương sau và danh sách chương: mở chương đó, chưa phát, một danh sách', async () => {
      await play(2)
      await run(12_000)
      await press('Chương trước')
      await run()
      expect(screen).toHavePathname(at(1))
      shown(1)
      expect(heard()).toEqual([])
      expect(live()).toHaveLength(1)
      // Where the old one was, before anything is said about the new one.
      expect(places().at(-1)).toEqual([2, 12])
      expect(button('Chương trước').props.accessibilityState).toMatchObject({ disabled: true })
      await press('Danh sách chương')
      await press(/^Chương 4: Tên 4/)
      await run()
      expect(screen).toHavePathname(at(4))
      expect(button('Chương sau').props.accessibilityState).toMatchObject({ disabled: true })
    })
  })

  describe('chương sau không tải được', () => {
    it('thử một lần, thêm một lần ở phút cuối; phát hết rồi dừng, báo lỗi; Thử lại phát chương sau từ đầu', async () => {
      serveAudio()
      on(AUDIO(2), refused(500))
      await listen(at(1))
      await press('Phát')
      await run(30_000)
      expect(asked()).toEqual([1, 2])
      await run(20_000)
      expect(asked()).toEqual([1, 2, 2])
      expect(screen.queryByText('Không tải được chương sau')).toBeNull()
      await run(51_000)
      expect(heard()).toEqual([])
      expect(asked()).toEqual([1, 2, 2])
      expect(screen.getByText('Không tải được chương sau')).toBeOnTheScreen()
      expect(places().at(-1)).toEqual([1, 0])

      on(AUDIO(2), () => json(audio(2)))
      await press('Thử lại')
      await run(3000)
      expect(heard()).toEqual([[file(2), 3]])
      expect(screen.queryByText('Không tải được chương sau')).toBeNull()
      expect(live()).toHaveLength(1)
      shown(2)
    })

    /** Chapter 1 has ended, and chapter 2 could not be loaded. */
    const stuck = async () => {
      serveAudio()
      on(AUDIO(2), refused(500))
      await listen(at(1))
      await press('Phát')
      await run(101_000)
      expect(screen.getByText('Không tải được chương sau')).toBeOnTheScreen()
    }

    it('Thử lại rồi Tạm dừng trước khi có trả lời: lỗi còn đó; bấm Phát là phát chương sau, không phải chương đã hết', async () => {
      await stuck()
      const answer = hold(AUDIO(2))
      await press('Thử lại')
      await press('Tạm dừng')
      expect(screen.getByText('Không tải được chương sau')).toBeOnTheScreen()
      answer(json(audio(2)))
      await run(1000)
      expect(heard()).toEqual([])
      await press('Phát')
      await run(3000)
      expect(heard()).toEqual([[file(2), 3]])
      expect(screen.queryByText('Không tải được chương sau')).toBeNull()
    })

    it('báo lỗi rồi, tua lại trong chương đã hết: bấm Phát là nghe từ chỗ đó', async () => {
      await stuck()
      await press('Tới 15 giây')
      await press('Phát')
      await run(3000)
      expect(heard()).toEqual([[file(1), 18]])
    })

    it('hẹn giờ hết trong khi Thử lại đang chờ trả lời: không phát nữa', async () => {
      await stuck()
      await timer("15'")
      await run(895_000)
      const answer = hold(AUDIO(2))
      await press('Thử lại')
      await run(6000)
      button('Hẹn giờ: Tắt')
      answer(json(audio(2)))
      await run(2000)
      expect(heard()).toEqual([])
      expect(button('Phát')).toBeOnTheScreen()
    })

    it('bị giới hạn (429): không tự hỏi lại', async () => {
      serveAudio()
      on(AUDIO(2), refused(429))
      await listen(at(1))
      await press('Phát')
      await run(101_000)
      expect(asked()).toEqual([1, 2])
      expect(screen.getByText('Không tải được chương sau')).toBeOnTheScreen()
    })

    it('tới sau khi chương này đã hết: phát tiếp luôn, vẫn danh sách đó', async () => {
      serveAudio()
      const answer = hold(AUDIO(2))
      await listen(at(1))
      await press('Phát')
      await run(99_000)
      const before = list()
      await run(2000)
      expect(heard()).toEqual([])
      expect(screen.getByText('Đang tải…')).toBeOnTheScreen()
      phone.slow.add(file(2))
      answer(json(audio(2)))
      await run(2000)
      // Not the end of the old chapter, which the phone still tells.
      shown(2)
      expect(screen.getByText('00:00')).toBeOnTheScreen()
      phone.slow.clear()
      await run(2000)
      expect(list()).toBe(before)
      expect(heard()[0][0]).toBe(file(2))
      shown(2)
      expect(places().slice(-2)).toEqual([[1, 0], [2, 0]])
    })
  })

  describe('một tiếng thôi', () => {
    it('mở chương khác khi đang phát: chỗ cũ lưu trước, danh sách cũ được trả lại', async () => {
      await play(1)
      await run(7000)
      const old = list()
      await go(at(3))
      expect(old.released).toBe(true)
      expect(places().at(-1)).toEqual([1, 7])
      await press('Phát')
      await run(2000)
      expect(heard()).toEqual([[file(3), 2]])
    })

    it('quay lại màn nghe của chương trước đó: màn đó theo chương đang phát', async () => {
      await play(1)
      await go(at(3))
      await press('Phát')
      await back()
      await run(1000)
      expect(heard()).toEqual([[file(3), 1]])
      expect(screen).toHavePathname(at(3))
    })

    it('chương sau của chương cũ tới khi đã mở chương khác: không xếp vào đâu', async () => {
      serveAudio()
      const answer = hold(AUDIO(2))
      await listen(at(1))
      await press('Phát')
      await run(1000)
      await go(at(3))
      await press('Phát')
      await run(1000)
      answer(json(audio(2)))
      await run(1000)
      expect(list().sources).toEqual([file(3), file(4)])
      expect(heard()).toEqual([[file(3), 2]])
    })

    it('đăng xuất: dừng, gỡ điều khiển màn khóa, ẩn trình phát nhỏ, bỏ chỗ chưa gửi', async () => {
      await play(1)
      await go('/toi')
      await run(5000)
      expect(player()).toBeOnTheScreen()
      const before = list()
      // Before the screens are gone, and before anyone else can sign in.
      const silent = jest.fn(() => expect(heard()).toEqual([]))
      const stop = onSignOut(silent)
      await act(async () => signOut())
      stop()
      expect(silent).toHaveReturned()
      expect(heard()).toEqual([])
      expect(before.lock).toBeNull()
      expect(live()).toEqual([])
      await run(2000)
      expect(player()).toBeNull()
      expect(places()).toEqual([])
    })

    it('đăng xuất khi chương sau đang trên đường: không phát gì cho người sau', async () => {
      serveAudio()
      const answer = hold(AUDIO(2))
      await listen(at(1))
      await press('Phát')
      await run(1000)
      await act(async () => signOut())
      answer(json(audio(2)))
      await run(2000)
      expect(live()).toEqual([])
      expect(places()).toEqual([])
    })
  })
})

it('chỉ phần hiện thời gian vẽ lại theo tiếng, màn bên dưới thì không', async () => {
  const drawn = jest.fn()
  // As the real screens do.
  function Story() { useRoom(); drawn(); return null }
  serveAudio()
  await stored('minhan')
  await renderRouter({ appDir: './app', overrides: { '(app)/truyen/[slug]/index': Story } }, { initialUrl: at(1) })
  await settle(100)
  await run()
  await press('Phát')
  await go(PAGE)
  await run(1000)
  const before = drawn.mock.calls.length
  expect(player()).toBeOnTheScreen()
  await run(20_000)
  expect(drawn.mock.calls.length).toBe(before)
})
