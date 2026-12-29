import { AN, count, hold, json, on, requests, storedCookie, unauthenticated } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { appleAccount, asked, build, failed, phone, resetAccounts } from '../auth/native-accounts'
import { leaveApp, settle } from '../lists'
import { button, open, press } from '../story/screen'
import { changePerson } from './screen'

const PROVIDERS = 'GET /api/v1/auth-providers'
const ACCOUNTS = 'GET /api/auth/list-accounts'
const DELETE = 'DELETE /api/v1/me'
const SCREEN = '/toi/xoa-tai-khoan'
const DONE = 'Đã xóa tài khoản.'
const REFUSED = 'Apple chưa xác nhận nên tài khoản chưa bị xóa. Bấm "Xóa vĩnh viễn" lần nữa thì tài khoản bị xóa mà không gỡ được liên kết ở Apple.'
const ASKS = 'Tài khoản này có đăng nhập bằng Apple: Apple sẽ hỏi bạn xác nhận trước khi xóa.'
const NOT_SENT = 'Yêu cầu xóa tài khoản vừa đăng xuất chưa được gửi đi.'
const linked = (...ids: string[]) => on(ACCOUNTS, () => json(ids.map((providerId) => ({ id: `row-${providerId}`, providerId, accountId: `${providerId}-minhan`, userId: AN.id, scopes: [] }))))
const bodies = () => requests.filter((r) => r.route === DELETE).map((r) => r.body as unknown)
const remove = async () => {
  await fireEvent.changeText(screen.getByLabelText(`Gõ email ${AN.email} để xác nhận`), AN.email)
  await press('Xóa vĩnh viễn')
}
/** From "Sửa hồ sơ", where the way to the screen is. */
const reopen = async () => {
  await press('Hủy')
  // A second link is not followed while the first screen still moves.
  await settle(600)
  await press('Xóa tài khoản')
}
const kept = async () => {
  expect(count(DELETE)).toBe(0)
  expect(screen).toHavePathname(SCREEN)
  expect(screen.queryByText(DONE)).toBeNull()
  expect(await storedCookie()).toContain('"minhan"')
}

beforeEach(() => {
  resetAccounts()
  jest.useFakeTimers()
  build('ios')
  phone.apple = async () => appleAccount('minhan')
  on('GET /api/v1/me/delete-preview', () => json({ stories: 0 }))
  on(DELETE, () => new Response(null, { status: 204 }))
  on(PROVIDERS, () => json({ google: true, apple: true }))
  linked('credential', 'apple')
})
afterEach(resetAccounts)

it('tài khoản có Apple: hỏi Apple một mã mới rồi gửi kèm', async () => {
  await open(SCREEN)
  expect(screen.getByText(ASKS)).toBeOnTheScreen()
  await remove()
  expect(asked('apple')).toHaveLength(1)
  expect(bodies()).toEqual([{ confirmEmail: AN.email, appleCode: 'apple-code-minhan' }])
  expect(screen).toHavePathname('/dang-nhap')
  expect(screen.getByText(DONE)).toBeOnTheScreen()
})

it('bấm hủy ở khung của Apple: không xóa, không báo lỗi, bấm lại được', async () => {
  await open(SCREEN)
  phone.apple = async () => { throw failed('ERR_REQUEST_CANCELED') }
  await remove()
  await kept()
  expect(screen.queryByText(/lỗi|chưa|canceled|English/)).toBeNull()
  // Not an empty line of error either: it would be read out.
  expect(screen.queryByText('')).toBeNull()
  expect(button('Xóa vĩnh viễn')).toBeEnabled()
  phone.apple = async () => appleAccount('minhan')
  await press('Xóa vĩnh viễn')
  // Closing the sheet is not a failure at Apple: it asks again.
  expect(bodies()).toEqual([{ confirmEmail: AN.email, appleCode: 'apple-code-minhan' }])
})

it.each(['ERR_REQUEST_UNKNOWN', 'ERR_REQUEST_FAILED', ''])('Apple không xác nhận được (%s): chưa xóa và nói rõ; bấm lần nữa thì xóa, không mở khung, không gửi mã', async (code) => {
  await open(SCREEN)
  phone.apple = async () => { throw failed(code) }
  await remove()
  await kept()
  expect(screen.getByText(REFUSED)).toBeOnTheScreen()
  // Apple will not be asked again.
  expect(screen.queryByText(ASKS)).toBeNull()
  phone.apple = async () => appleAccount('minhan')
  await press('Xóa vĩnh viễn')
  expect(asked('apple')).toHaveLength(1)
  expect(bodies()).toEqual([{ confirmEmail: AN.email }])
  expect(screen.getByText(DONE)).toBeOnTheScreen()
})

it('Apple không xác nhận, rồi lệnh xóa cũng lỗi: lần sau vẫn không hỏi Apple; mở lại màn thì hỏi', async () => {
  await open('/toi/ho-so')
  await press('Xóa tài khoản')
  phone.apple = async () => { throw failed('ERR_REQUEST_UNKNOWN') }
  await remove()
  on(DELETE, () => json({}, 500))
  await press('Xóa vĩnh viễn')
  expect(screen.queryByText(REFUSED)).toBeNull()
  await press('Xóa vĩnh viễn')
  expect(asked('apple')).toHaveLength(1)
  expect(bodies()).toEqual([{ confirmEmail: AN.email }, { confirmEmail: AN.email }])
  await reopen()
  phone.apple = async () => appleAccount('minhan')
  on(DELETE, () => new Response(null, { status: 204 }))
  await remove()
  expect(asked('apple')).toHaveLength(2)
  expect(bodies().at(-1)).toEqual({ confirmEmail: AN.email, appleCode: 'apple-code-minhan' })
})

it('máy đang dùng Tài khoản Apple của người khác: xóa, nhưng không gửi mã của người đó', async () => {
  await open(SCREEN)
  phone.apple = async () => appleAccount('nguoi-khac')
  await remove()
  expect(bodies()).toEqual([{ confirmEmail: AN.email }])
})

it.each<[string, () => void, string[]]>([
  ['tài khoản không có Apple', () => linked('credential', 'google'), [PROVIDERS, ACCOUNTS]],
  ['máy chủ không nhận Apple', () => on(PROVIDERS, () => json({ google: true, apple: false })), [PROVIDERS]],
  ['bản iPhone không có mã', () => build('ios', {}), []],
  ['Android', () => build('android'), []],
])('%s: xóa ngay, không có khung của Apple, không gửi mã', async (_, given, before) => {
  given()
  await open(SCREEN)
  expect(screen.queryByText(ASKS)).toBeNull()
  const start = requests.length
  await remove()
  expect(requests.slice(start).map((r) => r.route).filter((route) => !route.includes('/auth/get-session'))).toEqual(expect.arrayContaining([...before, DELETE]))
  expect(requests.slice(start).filter((r) => r.route === ACCOUNTS)).toHaveLength(before.includes(ACCOUNTS) ? 1 : 0)
  expect(bodies()).toEqual([{ confirmEmail: AN.email }])
  expect(asked('apple')).toEqual([])
  expect(screen.getByText(DONE)).toBeOnTheScreen()
})

it.each([PROVIDERS, ACCOUNTS])('chưa biết tài khoản có Apple không (%s lỗi): không xóa, báo lỗi, thử lại được', async (route) => {
  await open(SCREEN)
  on(route, () => json({}, 500))
  await remove()
  await kept()
  expect(screen.getByText('Có lỗi xảy ra, vui lòng thử lại')).toBeOnTheScreen()
  on(PROVIDERS, () => json({ google: true, apple: true }))
  linked('apple')
  await press('Xóa vĩnh viễn')
  expect(bodies()).toHaveLength(1)
})

describe('phiên hết khi còn đang hỏi', () => {
  /** The session is over on the server; the app learns it from its profile, as it does on every return. */
  const thrownOut = async () => {
    on('GET /api/v1/me', ({ cookie }) => (cookie?.includes('binh') ? json({ ...AN, id: 'binh', name: 'Bình', email: 'binh@example.com' }) : unauthenticated()))
    await leaveApp(1000)
    expect(screen).toHavePathname('/dang-nhap')
  }

  it.each([[false], [true]])('khung của Apple còn mở, người khác đã vào: %s. Không xóa tài khoản nào, không nói là đã xóa', async (next) => {
    const sheet = Promise.withResolvers<ReturnType<typeof appleAccount>>()
    phone.apple = () => sheet.promise
    await open(SCREEN)
    await remove()
    await thrownOut()
    if (next) await changePerson()
    await act(async () => sheet.resolve(appleAccount('minhan')))
    await settle()
    expect(count(DELETE)).toBe(0)
    expect(screen.queryByText(/đã được xóa|Đã xóa/)).toBeNull()
    expect(screen.getByText(NOT_SENT)).toBeOnTheScreen()
    if (next) expect(screen.getByText('Xin chào, Bình')).toBeOnTheScreen()
  })

  it.each<[string, () => Response, boolean]>([
    ['chưa rõ kết quả', () => json({}, 500), true],
    ['bị từ chối', () => json({ error: { code: 'VALIDATION_ERROR', message: 'Sai', fields: { confirmEmail: 'Email không khớp' } } }, 400), false],
  ])('lần xóa trước đã gửi và %s: chỉ nói "chưa gửi" khi chắc chắn', async (_, answer, unsure) => {
    await open('/toi/ho-so')
    await press('Xóa tài khoản')
    on(DELETE, answer)
    await remove()
    // Left and opened again: what is not known stays so.
    await reopen()
    const sheet = Promise.withResolvers<ReturnType<typeof appleAccount>>()
    phone.apple = () => sheet.promise
    await remove()
    await thrownOut()
    await act(async () => sheet.resolve(appleAccount('minhan')))
    await settle()
    expect(count(DELETE)).toBe(1)
    expect(screen.queryByText(NOT_SENT) === null).toBe(unsure)
    expect(screen.queryByText('Phiên đã hết. Đăng nhập lại để biết tài khoản đã xóa chưa.') !== null).toBe(unsure)
  })

  it('đang hỏi các cách đăng nhập: cũng vậy, và khung của Apple không mở ra trước mặt người sau', async () => {
    const answer = hold(ACCOUNTS)
    await open(SCREEN)
    await remove()
    await thrownOut()
    await changePerson()
    await act(async () => answer(json([{ providerId: 'apple', accountId: 'apple-minhan' }])))
    await settle()
    expect(asked('apple')).toEqual([])
    expect(count(DELETE)).toBe(0)
    expect(screen.queryByText(/đã được xóa|Đã xóa/)).toBeNull()
  })
})
