import { AN, BINH, count, hold, json, on } from '../server'
import { act, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { depth } from '../depth'
import { leaveApp, settle } from '../lists'
import { bell, notice, noticePages, NOTICES, READ } from '../me/screen'
import { back } from '../reader/text-screen'
import { open, serve } from '../story/screen'
import { arrive, arriveInFront, phone, tap } from './native-notifications'
import { enter, forgetPush, leave, openSignedOut, preparePush, turnedOnBefore } from './screen'

const done = () => new Response(null, { status: 204 })
const push = (id: string, data: unknown = { id, href: '/truyen/mua-ha' }) => ({ id, tag: `notice:${id}`, body: 'Có tin mới', data })
/** The person taps it while the app is open or behind. */
const tapNow = async (one: ReturnType<typeof push>) => { await act(async () => tap(one)); await settle(100) }

let all: ReturnType<typeof notice>[]
beforeEach(() => {
  jest.useFakeTimers()
  preparePush()
  serve()
  all = [notice(1), notice(2)]
  on(NOTICES, noticePages(() => all))
  for (const item of all) on(READ(item.id), () => { item.read = true; return done() })
})
afterEach(forgetPush)

it('chạm khi app tắt hẳn: đánh dấu đã đọc, mở đúng màn đúng một lần', async () => {
  tap(push('n1'))
  const app = await open('/')
  expect(screen).toHavePathname('/truyen/mua-ha')
  expect(depth(app)).toBe(1)
  expect(count(READ('n1'))).toBe(1)
  await back()
  expect(screen).toHavePathname('/')
  expect(bell()).toBe('Thông báo, 1 chưa đọc')

  // Android starts a closed app from the list of recent apps with the tap that opened it before.
  await screen.unmount()
  tap(push('n1'))
  await open('/')
  expect(screen).toHavePathname('/')
  expect(count(READ('n1'))).toBe(1)
})

it('chạm khi app ở nền, đến hai lần: một màn, một lần đánh dấu; thông báo khác thì mở tiếp', async () => {
  serve({ slug: 'khac' })
  const app = await open('/')
  const one = push('n1')
  await tapNow(one)
  await settle(1000)
  await tapNow(one)
  expect(screen).toHavePathname('/truyen/mua-ha')
  expect([depth(app), count(READ('n1'))]).toEqual([1, 1])
  await tapNow(push('n2', { id: 'n2', href: '/truyen/mua-ha/binh-luan' }))
  expect(screen).toHavePathname('/truyen/mua-ha/binh-luan')
  expect(count(READ('n2'))).toBe(1)
  await tapNow(one)
  expect(screen).toHavePathname('/truyen/mua-ha/binh-luan')
  expect(count(READ('n1'))).toBe(1)
})

it('chạm khi đã đăng xuất: đăng nhập xong thì vào màn đó', async () => {
  const app = await openSignedOut()
  await tapNow(push('n1'))
  expect(screen).toHavePathname('/dang-nhap')
  expect(count(READ('n1'))).toBe(0)
  await enter(AN.email)
  expect(screen).toHavePathname('/truyen/mua-ha')
  expect([depth(app), count(READ('n1'))]).toEqual([1, 1])
  await back()
  expect(screen).toHavePathname('/')
})

it('chạm rồi đăng xuất trước khi mở được: người sau không vào màn đó', async () => {
  const me = hold('GET /api/v1/me')
  tap(push('n1'))
  await open('/')
  await leave()
  on('GET /api/v1/me', () => json(BINH))
  await enter(BINH.email)
  await act(async () => me(json(AN)))
  await settle(100)
  expect(screen).toHavePathname('/')
  expect(count(READ('n1'))).toBe(0)
})

it.each<[string, unknown]>([
  ['địa chỉ ngoài', { id: 'n1', href: 'https://evil.com' }],
  ['đường dẫn leo ra ngoài', { id: 'n1', href: '/truyen/../x' }],
  ['href không phải chữ', { id: 'n1', href: 5 }],
  ['thiếu id', { href: '/truyen/mua-ha' }],
  ['không có data', null],
  ['data là chữ', 'xin chào'],
])('href lạ trong data: mở màn Thông báo (%s)', async (_, data) => {
  await open('/')
  await tapNow(push('n1', data))
  expect(screen).toHavePathname('/thong-bao')
  // Its dot is how the person finds it there.
  expect(count(READ('n1'))).toBe(0)
  await back()
  expect(screen).toHavePathname('/')
})

it('href /thong-bao (truyện không được nêu tên): mở danh sách, không đánh dấu đã đọc, không chồng hai màn', async () => {
  const app = await open('/')
  await tapNow(push('n1', { id: 'n1', href: '/thong-bao' }))
  expect(screen).toHavePathname('/thong-bao')
  expect(screen.getByRole('link', { name: /^Tin 1,.*Chưa đọc$/ })).toBeOnTheScreen()
  expect(count(READ('n1'))).toBe(0)
  all.unshift(notice(3))
  await tapNow(push('n3', { id: 'n3', href: '/thong-bao' }))
  expect(depth(app)).toBe(1)
  expect(screen.getByRole('link', { name: /^Tin 3,/ })).toBeOnTheScreen()
})

it('sau khi chạm: số ở chuông và danh sách là mới, kể cả khi không đánh dấu được', async () => {
  await open('/thong-bao')
  expect(bell()).toBe('Thông báo, 2 chưa đọc')
  all.unshift(notice(3))
  on(READ('n3'), () => json({}, 500))
  await tapNow(push('n3'))
  await back()
  expect(bell()).toBe('Thông báo, 3 chưa đọc')
  expect(screen.getByRole('link', { name: /^Tin 3,/ })).toBeOnTheScreen()
})

it('app đang mở: làm mới số ở chuông, không hiện banner', async () => {
  await open('/')
  expect(bell()).toBe('Thông báo, 2 chưa đọc')
  all.unshift(notice(3))
  await act(() => arriveInFront(push('n3')))
  await settle(100)
  expect(bell()).toBe('Thông báo, 3 chưa đọc')
  expect([phone.shown, phone.sounds]).toEqual([[], 0])
  expect(screen).toHavePathname('/')
})

it('đăng xuất: thông báo chưa mở của người đó bị bỏ', async () => {
  turnedOnBefore(AN.id)
  await open('/')
  arrive(push('n1'))
  await leave()
  expect(phone.shown).toEqual([])
  await enter(BINH.email)
  expect(screen).toHavePathname('/')
  await leaveApp(5000)
  await act(async () => router.canGoBack())
  expect(count(READ('n1'))).toBe(0)
})
