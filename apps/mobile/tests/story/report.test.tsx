import { AN, BINH, count, hold, on, requests, unauthenticated } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { NOTE_MAX } from '@truyenoi/api/chapter-report'
import { STORY_REPORT_REASONS } from '@truyenoi/api/content-report'
import { signOut } from '@/api/auth'
import { back, refuse, visit } from '../comments/screen'
import { settle } from '../lists'
import { modalOf } from '../ui/wrapper'
import { button, open, PAGE, press, serve, signInAs, texts } from './screen'

const REPORT = 'POST /api/v1/stories/mua-ha/report'
const THANKS = 'Đã gửi báo cáo. Cảm ơn bạn, quản trị viên sẽ xem xét.'
const done = () => new Response(null, { status: 204 })
const note = () => screen.getByLabelText('Ghi chú (không bắt buộc)')
const choose = (name: string) => fireEvent.press(screen.getByRole('radio', { name }))
const bodies = () => requests.filter((r) => r.route === REPORT).map((r) => r.body)
/** The button under the thanks; the X above has the same name. */
const leave = async () => { await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' }).at(-1)!); await settle() }
const start = async () => { serve(); await open(); await press('Báo cáo truyện') }

it('đủ lý do như web, phải chọn một, gửi kèm ghi chú, xong thì cảm ơn', async () => {
  await start()
  expect(screen.getByRole('header', { name: 'Báo cáo truyện' })).toBeOnTheScreen()
  expect(screen.getByText('Tác giả không biết ai đã báo cáo.')).toBeOnTheScreen()
  expect(screen.getByText('Truyện này vi phạm điều gì?')).toBeOnTheScreen()
  expect(screen.getAllByRole('radio')).toHaveLength(STORY_REPORT_REASONS.length)
  STORY_REPORT_REASONS.forEach(({ label }, i) => expect(screen.getAllByRole('radio')[i]).toHaveTextContent(label))
  expect(note().props.maxLength).toBe(NOTE_MAX)

  await press('Gửi báo cáo')
  expect(screen.getByText('Chọn một lý do')).toBeOnTheScreen()
  expect(count(REPORT)).toBe(0)
  await choose('Truyện 18+ không gắn nhãn')
  expect(screen.queryByText('Chọn một lý do')).toBeNull()
  await fireEvent.changeText(note(), ' Chương 3 ')

  const answer = hold(REPORT)
  await press('Gửi báo cáo')
  expect(button('Gửi báo cáo')).toBeDisabled()
  // Not away while it is being sent, by the X or by the phone's Back: nobody would see that it failed.
  await press('Đóng')
  await fireEvent(modalOf(note())!, 'requestClose')
  await settle()
  expect(note().props.value).toBe(' Chương 3 ')
  await act(async () => answer(done()))
  await settle()
  expect(screen.getByText(THANKS)).toBeOnTheScreen()
  expect(bodies()).toEqual([{ reason: 'rating', note: 'Chương 3' }])
  expect(screen.queryByRole('button', { name: 'Gửi báo cáo' })).toBeNull()
  await leave()
  expect(screen.queryByText(THANKS)).toBeNull()
})

it('đã gửi thì không gửi lại được cho tới khi đăng xuất; người sau và lần sau thì gửi được, trả lời như lần đầu', async () => {
  serve()
  await open('/')
  await visit(PAGE)
  await press('Báo cáo truyện')
  on(REPORT, done)
  await choose('Khác')
  await press('Gửi báo cáo')
  await leave()
  expect(button('Đã báo cáo truyện')).toBeDisabled()
  // The page is gone for longer than React Query remembers a request by itself.
  await back()
  await settle(6 * 60_000)
  await visit(PAGE)
  expect(button('Đã báo cáo truyện')).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Báo cáo truyện' })).toBeNull()

  for (const who of [BINH, AN]) {
    await act(async () => { await signOut() })
    await settle(100)
    await signInAs(who)
    await visit(PAGE)
    expect(texts(/báo cáo/i)).toEqual(['Báo cáo truyện'])
    await press('Báo cáo truyện')
    await choose('Khác')
    await press('Gửi báo cáo')
    expect(screen.getByText(THANKS)).toBeOnTheScreen()
  }
  expect(bodies()).toEqual(Array(3).fill({ reason: 'other', note: null }))
})

it('truyện của mình không có nút báo cáo, vẫn có báo vi phạm bản quyền', async () => {
  serve({ viewer: { isOwner: true } })
  await open()
  expect(screen.queryByRole('button', { name: 'Báo cáo truyện' })).toBeNull()
  expect(button('Báo vi phạm bản quyền')).toBeOnTheScreen()
})

it('gửi lỗi: lời của máy chủ hiện trong tờ, lý do và chữ đã gõ còn nguyên, gửi lại được', async () => {
  await start()
  await choose('Vi phạm pháp luật')
  await fireEvent.changeText(note(), 'Chương 3')
  const failures: [() => Response, string][] = [
    [refuse(429, 'Bạn thao tác quá nhanh'), 'Bạn thao tác quá nhanh'],
    [refuse(403, 'Bạn không báo cáo được truyện của mình'), 'Bạn không báo cáo được truyện của mình'],
    [() => { throw new TypeError('Network request failed') }, 'Không kết nối được máy chủ'],
  ]
  for (const [answer, message] of failures) {
    on(REPORT, answer)
    await press('Gửi báo cáo')
    expect(screen.getByText(message)).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: 'Vi phạm pháp luật' })).toBeChecked()
    expect(note().props.value).toBe('Chương 3')
  }
  // Each try counts against the person's limit: none goes out by itself.
  await settle(60_000)
  expect(count(REPORT)).toBe(failures.length)
  on(REPORT, done)
  await press('Gửi báo cáo')
  expect(screen.getByText(THANKS)).toBeOnTheScreen()
})

it('máy chủ bản cũ chưa có đường này: báo lỗi thường, không đóng tờ', async () => {
  await start()
  await choose('Khác')
  on(REPORT, () => new Response('<!DOCTYPE html>', { status: 404, headers: { 'content-type': 'text/html' } }))
  await press('Gửi báo cáo')
  expect(button('Gửi báo cáo')).toBeEnabled()
  expect(screen.getByText('Có lỗi xảy ra, vui lòng thử lại')).toBeOnTheScreen()
  expect(screen.queryByText(THANKS)).toBeNull()
})

it('đóng khi chưa gửi: không gửi gì, lần sau là tờ mới', async () => {
  await start()
  await choose('Khác')
  await fireEvent.changeText(note(), 'chữ')
  await press('Đóng')
  await press('Báo cáo truyện')
  expect(note().props.value).toBe('')
  expect(screen.getByRole('radio', { name: 'Khác' })).not.toBeChecked()
  expect(count(REPORT)).toBe(0)
})

it('hết phiên khi đang gửi: về màn đăng nhập, không có lời nào về báo cáo', async () => {
  await start()
  await choose('Khác')
  on(REPORT, unauthenticated)
  await press('Gửi báo cáo')
  await screen.findByRole('header', { name: 'Đăng nhập' })
  await settle(100)
  expect(texts(/báo cáo/i)).toEqual([])
})
