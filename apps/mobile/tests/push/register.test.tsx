import { AN, BINH, count, hold, json, on } from '../server'
import { act, screen } from '@testing-library/react-native'
import { Linking } from 'react-native'
import { kv } from '@/api/storage'
import { appState, leaveApp, settle } from '../lists'
import { go } from '../reader/text-screen'
import { button, open, press } from '../story/screen'
import { arrive, phone, reachable, restart, TOKEN } from './native-notifications'
import { arrivesFor, DELETE, enter, flip, forgetPush, isOn, leave, network, noSwitch, offline, online, openSignedOut, preparePush, pushSwitch, PUT, sent, server, TITLE, turnedOnBefore } from './screen'

const HINT = 'Báo ngay khi có chương mới, kể cả khi đã đóng app.'
const BLOCKED = 'Bạn đã chặn thông báo. Mở cài đặt của điện thoại để cho phép.'
const FAILED = 'Không bật được thông báo. Vui lòng thử lại.'
const SETTINGS = 'Mở cài đặt'
const refused = () => json({ error: { code: 'INTERNAL', message: 'Máy chủ đang bận' } }, 500)
const saved = ({ cookie }: { cookie: string | null }) => { server.row = { user: AN.id, cookie: cookie! }; return new Response(null, { status: 204 }) }
const NOTICE = { id: 'n1', tag: 'story:s1', body: 'Chương mới', data: { id: 'n1', href: '/truyen/mua-ha' } }
const blocked = () => {
  noSwitch()
  expect(screen.getByText(BLOCKED)).toBeOnTheScreen()
  expect(button(SETTINGS)).toBeOnTheScreen()
}
function later<T>() {
  let give!: (value: T) => void
  const promise = new Promise<T>((resolve) => { give = resolve })
  return { promise, give }
}

beforeEach(() => { jest.useFakeTimers(); preparePush() })
afterEach(forgetPush)

describe('quyền', () => {
  it('không xin quyền khi mở app; chỉ xin khi gạt bật', async () => {
    await open('/toi')
    await leaveApp(5000)
    // A new installation on Android 13 says "denied", although nobody was asked.
    expect(isOn()).toBe(false)
    expect(screen.getByText(HINT)).toBeOnTheScreen()
    expect(screen.queryByText(BLOCKED)).toBeNull()
    expect([phone.asked, phone.device, phone.channels.size]).toEqual([0, null, 0])

    await flip()
    expect(phone.asked).toBe(1)
    expect(phone.channels.get('default')).toEqual({ name: 'Thông báo', importance: 5 })
    expect(sent(PUT)).toEqual([{ who: AN.id, body: { token: TOKEN, platform: 'android' } }])
    expect(isOn()).toBe(true)
    expect(arrivesFor()).toBe(AN.id)
  })

  it('bị từ chối: state denied, có nút mở cài đặt hệ thống', async () => {
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
    const answer = later<boolean>()
    phone.answer = answer.promise
    await open('/toi')
    await flip()
    // The question is a screen of its own: the app is in front again before it hears the answer (ReactActivityDelegate.onResume).
    await appState('background')
    await appState('active')
    await act(async () => answer.give(false))
    await settle()
    blocked()
    expect(sent(PUT)).toEqual([])
    expect(phone.device).toBeNull()
    await press(SETTINGS)
    expect(settings).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['quay lại app', () => leaveApp(5000)],
    ['mở lại màn', async () => { await go('/'); await go('/toi') }],
  ])('từ chối một lần, rồi %s: có lại công tắc và hỏi lại; từ chối lần nữa thì chặn hẳn', async (_, comeBack) => {
    phone.answer = false
    await open('/toi')
    await flip()
    blocked()
    await comeBack()
    expect(isOn()).toBe(false)
    await flip()
    expect(phone.asked).toBe(2)
    blocked()
    await comeBack()
    blocked()
  })

  it('cho phép trong cài đặt của máy rồi quay lại: có công tắc, gạt là bật', async () => {
    phone.refusals = 2
    await open('/toi')
    blocked()
    phone.allowed = true
    await leaveApp(5000)
    expect(isOn()).toBe(false)
    await flip()
    expect([isOn(), phone.asked]).toEqual([true, 0])
  })

  it('trước Android 13: không hỏi gì, đang cho phép thì bật được ngay', async () => {
    Object.assign(phone, { asks: false, allowed: true })
    await open('/toi')
    expect(isOn()).toBe(false)
    await flip()
    expect([isOn(), phone.asked]).toEqual([true, 0])
  })

  it('trước Android 13, đã tắt trong cài đặt: chặn ngay, kể cả khi tắt lúc màn đang mở', async () => {
    Object.assign(phone, { asks: false, allowed: true })
    await open('/toi')
    phone.allowed = false
    // Nothing is asked: the request comes back refused at once.
    await flip()
    blocked()
    await leaveApp(5000)
    blocked()
    expect(phone.asked).toBe(0)
  })

  it.each([['Android 13', true], ['trước Android 13', false]])('đang bật mà tắt quyền trong cài đặt, %s: không bao giờ hiện là bật', async (_, asks) => {
    phone.asks = asks
    turnedOnBefore(AN.id)
    await open('/toi')
    expect(isOn()).toBe(true)
    phone.allowed = false
    await leaveApp(5000)
    if (!asks) return blocked()
    expect(isOn()).toBe(false)
    // Turning it on again fails: nothing of the time before may come back.
    on(PUT, refused)
    await flip()
    await leaveApp(5000)
    expect([isOn(), kv.get('push-user'), phone.device]).toEqual([false, null, null])
  })
})

describe('bật và tắt', () => {
  it('công tắc chỉ chạy sau khi máy chủ đã lưu', async () => {
    await open('/toi')
    const put = hold(PUT)
    await flip()
    expect(pushSwitch().props.accessibilityState).toEqual({ checked: false, disabled: true })
    await act(async () => put(new Response(null, { status: 204 })))
    await settle()
    expect(pushSwitch().props.accessibilityState).toEqual({ checked: true, disabled: false })
  })

  it('máy chủ không lưu được: báo lý do, không để lại gì ở máy; bật lại thì được', async () => {
    await open('/toi')
    on(PUT, refused)
    await flip()
    expect(isOn()).toBe(false)
    expect(screen.getByText('Máy chủ đang bận')).toBeOnTheScreen()
    expect([kv.get('push-user'), kv.get('push-token'), phone.device, phone.auto]).toEqual([null, null, null, false])

    on(PUT, saved)
    await flip()
    expect(isOn()).toBe(true)
    // The library follows a new token of Google by itself again.
    expect(phone.auto).toBe(true)
    expect(arrivesFor()).toBe(AN.id)
  })

  it('mất mạng: báo bằng tiếng Việt, công tắc đứng yên; có mạng thì gỡ nốt phần còn lại', async () => {
    await open('/toi')
    on(PUT, () => { phone.offline = true; return refused() })
    await flip()
    expect(isOn()).toBe(false)
    expect(phone.device).not.toBeNull()
    await leaveApp(5000)
    expect(phone.device).not.toBeNull()
    online()
    await leaveApp(5000)
    expect(phone.device).toBeNull()

    offline()
    await flip()
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    expect(isOn()).toBe(false)
  })

  it('không bật được: báo ngay, không đợi gỡ xong; gạt lại ngay cũng bật được', async () => {
    const removal = later<void>()
    phone.slowRemoval = removal.promise
    await open('/toi')
    on(PUT, refused)
    await flip()
    expect(screen.getByText('Máy chủ đang bận')).toBeOnTheScreen()
    expect(pushSwitch()).toBeEnabled()
    on(PUT, saved)
    await flip()
    await act(async () => removal.give())
    await settle(100)
    expect(isOn()).toBe(true)
    expect(arrivesFor()).toBe(AN.id)
  })

  it('Expo không trả lời: sau 15 giây thì thôi, bật lại được; câu trả lời muộn không để lại gì', async () => {
    const expo = later<void>()
    phone.slow = expo.promise
    await open('/toi')
    await flip()
    await settle(14_000)
    expect(pushSwitch()).toBeDisabled()
    await settle(1000)
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    expect(isOn()).toBe(false)
    expect(phone.device).toBeNull()

    await act(async () => expo.give())
    await settle()
    expect(arrivesFor()).toBeNull()
    // What the answer brought goes at the next return to the app.
    await leaveApp(5000)
    expect([phone.auto, isOn()]).toEqual([false, false])
    phone.slow = null
    await flip()
    expect(isOn()).toBe(true)
    expect(phone.auto).toBe(true)
    expect(arrivesFor()).toBe(AN.id)
  })

  it('tắt: máy chủ quên máy này, máy bỏ token; không tắt được thì vẫn bật và báo', async () => {
    turnedOnBefore(AN.id)
    await open('/toi')
    on(DELETE, refused)
    await flip()
    expect(isOn()).toBe(true)
    expect(screen.getByText('Máy chủ đang bận')).toBeOnTheScreen()
    expect(arrivesFor()).toBe(AN.id)

    // The server hears it, Google does not.
    on(DELETE, () => { server.row = null; phone.offline = true; return new Response(null, { status: 204 }) })
    await flip()
    expect(isOn()).toBe(false)
    expect(sent(DELETE).at(-1)).toEqual({ who: AN.id, body: { token: TOKEN } })
    expect([phone.auto, server.row]).toEqual([false, null])
    const before = count(PUT)
    online()
    await leaveApp(5000)
    expect([phone.device, count(PUT), isOn()]).toEqual([null, before, false])
  })
})

describe('mỗi lần mở app', () => {
  it('đã bật: mỗi lần mở app đăng ký lại token nếu token hoặc người dùng đã đổi', async () => {
    turnedOnBefore(AN.id)
    phone.device = 'google-moi'
    await open('/')
    expect(sent(PUT)).toEqual([{ who: AN.id, body: { token: TOKEN, platform: 'android' } }])
    expect(arrivesFor()).toBe(AN.id)
    // Once in a session is enough.
    await leaveApp(5000)
    expect(count(PUT)).toBe(1)
    expect(phone.asked).toBe(0)
  })

  it('đăng ký lại bị lỗi: im lặng, vẫn là bật, lần quay lại sau thử tiếp', async () => {
    turnedOnBefore(AN.id)
    on(PUT, refused)
    await open('/toi')
    expect(screen.queryByText('Máy chủ đang bận')).toBeNull()
    expect(isOn()).toBe(true)
    expect(phone.device).not.toBeNull()
    await leaveApp(5000)
    expect(count(PUT)).toBe(2)
    // Or when the network comes back, but not each time the system says something about it.
    await network(true)
    await network(true)
    expect(count(PUT)).toBe(3)
    await network(false)
    await network(true)
    expect(count(PUT)).toBe(4)
  })

  it.each([['máy chủ trả lời', 1], ['máy chủ không trả lời', 0]])('còn việc gỡ từ trước mà người đó vẫn đăng nhập, %s: không gỡ token của họ', async (_, puts) => {
    turnedOnBefore(AN.id)
    kv.set('push-remove', '1')
    if (!puts) on('GET /api/v1/me', () => json({}, 500))
    await open('/')
    expect([count(PUT), phone.removals, phone.device]).toEqual([puts, 0, 'google-cu'])
  })

  it('đã bật nhưng quyền đã bị tắt: không đăng ký; cho phép lại thì đăng ký, không phải gạt', async () => {
    turnedOnBefore(AN.id)
    phone.allowed = false
    await open('/toi')
    expect([count(PUT), phone.asked]).toEqual([0, 0])
    phone.allowed = true
    await leaveApp(5000)
    expect([count(PUT), isOn()]).toEqual([1, true])
  })

  it('chưa ai bật ở máy này: không đăng ký, không gỡ gì', async () => {
    phone.allowed = true
    await open('/')
    await leaveApp(5000)
    await leave()
    await leaveApp(5000)
    expect([count(PUT), count(DELETE), phone.removals, phone.device]).toEqual([0, 0, 0, null])
  })
})

describe('đăng xuất và người khác', () => {
  it('đăng xuất: gỡ thông báo đang hiện và token; người đó đăng nhập lại thì có lại, không phải bật', async () => {
    turnedOnBefore(AN.id)
    await open('/toi')
    arrive(NOTICE)
    await leave()
    expect([phone.shown, phone.device, phone.auto]).toEqual([[], null, false])
    await enter(AN.email)
    expect(arrivesFor()).toBe(AN.id)
    await go('/toi')
    expect(isOn()).toBe(true)
    expect(phone.asked).toBe(0)
  })

  it('người khác đăng nhập: công tắc của người trước không sang người này, máy chủ và máy quên người trước', async () => {
    turnedOnBefore(AN.id)
    await open('/toi')
    await leave()
    const before = count(PUT)
    // The first person's session is still there: the server was not told.
    server.row = { user: AN.id, cookie: 'khac' }
    await enter(BINH.email)
    await go('/toi')
    expect(isOn()).toBe(false)
    expect(sent(DELETE)).toEqual([{ who: BINH.id, body: { token: TOKEN } }])
    expect(count(PUT)).toBe(before)
    expect([server.row, phone.device, kv.get('push-user'), kv.get('push-token')]).toEqual([null, null, null, null])

    await leave()
    await enter(AN.email)
    await go('/toi')
    expect(isOn()).toBe(false)
  })

  it('đăng xuất khi mất mạng: gỡ token ở hệ điều hành, và lần đăng nhập sau đăng ký token cho người mới', async () => {
    turnedOnBefore(AN.id)
    await open('/toi')
    offline()
    await leave()
    // Neither the server nor Google heard of it.
    expect(arrivesFor()).toBe(AN.id)
    await leaveApp(5000)
    expect(arrivesFor()).toBe(AN.id)

    online()
    await leaveApp(5000)
    expect(screen).toHavePathname('/dang-nhap')
    expect(reachable()).toBe(false)
    // The library does not register the phone again behind our back.
    phone.device = 'google-moi'
    restart()
    expect(reachable()).toBe(false)
    const { removals } = phone
    await leaveApp(5000)
    expect(phone.removals).toBe(removals)

    await enter(BINH.email)
    await go('/toi')
    await flip()
    expect(isOn()).toBe(true)
    expect(arrivesFor()).toBe(BINH.id)
    await leaveApp(5000)
    expect(arrivesFor()).toBe(BINH.id)
  })

  it('đăng xuất khi mất mạng, vẫn để app mở: có mạng lại là gỡ xong, cả thông báo tới trong lúc đó', async () => {
    turnedOnBefore(AN.id)
    await open('/toi')
    offline()
    await leave()
    online()
    arrive(NOTICE)
    expect(arrivesFor()).toBe(AN.id)
    await network(true)
    expect([reachable(), phone.shown]).toEqual([false, []])
  })

  it('thông báo tới sau khi đăng xuất lúc mất mạng: người khác vào thì không còn thấy, kể cả khi chưa gỡ được token', async () => {
    turnedOnBefore(AN.id)
    await open('/toi')
    offline()
    await leave()
    online()
    phone.offline = true
    arrive(NOTICE)
    await enter(BINH.email)
    expect(phone.device).not.toBeNull()
    expect(phone.shown).toEqual([])
  })

  it('đăng xuất khi mất mạng rồi tắt app: lần mở sau gỡ nốt, dù chưa ai đăng nhập', async () => {
    turnedOnBefore(AN.id)
    await open('/toi')
    offline()
    await leave()
    await screen.unmount()
    online()
    await openSignedOut()
    expect(reachable()).toBe(false)
  })

  it('đăng xuất khi mất mạng rồi chính người đó vào lại: đăng ký xong thì không gỡ nữa', async () => {
    turnedOnBefore(AN.id)
    await open('/toi')
    offline()
    await leave()
    online()
    await enter(AN.email)
    await leaveApp(5000)
    expect(arrivesFor()).toBe(AN.id)
  })

  it('lần gỡ của người trước còn đang chạy: không gỡ mất token của người sau', async () => {
    turnedOnBefore(AN.id)
    await open('/toi')
    const removal = later<void>()
    phone.slowRemoval = removal.promise
    await leave()
    await enter(BINH.email)
    await go('/toi')
    await flip()
    expect(isOn()).toBe(false)
    await act(async () => removal.give())
    await settle(100)
    expect(isOn()).toBe(true)
    expect(arrivesFor()).toBe(BINH.id)
  })

  it('đăng xuất khi đang bật, người sau bật ngay: lần gỡ của người trước không động vào của người sau', async () => {
    const expo = later<void>()
    phone.slow = expo.promise
    await open('/toi')
    await flip()
    await leave()
    await enter(BINH.email)
    await go('/toi')
    await flip()
    await act(async () => expo.give())
    await settle(100)
    expect(isOn()).toBe(true)
    expect(arrivesFor()).toBe(BINH.id)
  })

  it('đăng xuất khi đang bật: không bật cho ai, không báo gì trên màn đăng nhập', async () => {
    const expo = later<void>()
    phone.slow = expo.promise
    await open('/toi')
    await flip()
    await leave()
    await enter(BINH.email)
    await act(async () => expo.give())
    await settle(100)
    expect([count(PUT), phone.device, kv.get('push-user')]).toEqual([0, null, null])
    expect(screen.queryByText(FAILED)).toBeNull()
    expect(screen.queryByText(/kết thúc/)).toBeNull()
  })

  it('câu trả lời về quyền đến khi người khác đã bật: không động vào của người đó', async () => {
    const answer = later<boolean>()
    phone.answer = answer.promise
    await open('/toi')
    await flip()
    await leave()
    await enter(BINH.email)
    await go('/toi')
    phone.allowed = true
    await leaveApp(5000)
    await flip()
    expect(arrivesFor()).toBe(BINH.id)
    await act(async () => answer.give(true))
    await settle(100)
    expect(isOn()).toBe(true)
    expect(arrivesFor()).toBe(BINH.id)
    await leaveApp(5000)
    expect([isOn(), arrivesFor()]).toEqual([true, BINH.id])
  })
})

it('máy chủ không gửi được cho app: mục Thông báo như cũ', async () => {
  on('GET /api/v1/me/notify-settings', () => json({ kinds: ['reply'], emailDigest: false, emailVerified: true, emailAvailable: true }))
  await open('/toi')
  expect(screen.getByRole('switch', { name: /^Email/ })).toBeOnTheScreen()
  expect(screen.queryByText(TITLE)).toBeNull()
})
