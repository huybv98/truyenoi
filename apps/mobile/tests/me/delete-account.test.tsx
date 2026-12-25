import { AN, BINH, count, hold, json, offline, on, online, requests, storedCookie, unauthenticated } from '../server'
import { onlineManager } from '@tanstack/react-query'
import { act, fireEvent, screen } from '@testing-library/react-native'
import type { Me } from '@truyenoi/api/types'
import * as SecureStore from 'expo-secure-store'
import { Image } from 'expo-image'
import Storage from 'expo-sqlite/kv-store'
import { currentSession } from '@/api/auth'
import { leaveApp, settle } from '../lists'
import { back, go, heard, live, play, player, run } from '../listen/screen'
import { PROGRESS } from '../reader/screen'
import { button, open, press } from '../story/screen'
import { phone, resetPictures } from './native-pictures'
import { changePerson } from './screen'

const ME = 'GET /api/v1/me'
const PREVIEW = 'GET /api/v1/me/delete-preview'
const DELETE = 'DELETE /api/v1/me'
const SCREEN = '/toi/xoa-tai-khoan'
const ADMIN = 'Tài khoản quản trị không tự xóa được. Hãy nhờ quản trị viên khác hạ vai trò trước.'
const DONE = 'Đã xóa tài khoản.'
const UNSURE = 'Phiên đã hết. Đăng nhập lại để biết tài khoản đã xóa chưa.'
const OFFLINE = 'Không kết nối được máy chủ'
const gone = () => new Response(null, { status: 204 })

const as = (own: Partial<Me>) => on(ME, () => json({ ...AN, ...own }))
const field = () => screen.getByLabelText(`Gõ email ${AN.email} để xác nhận`)
const type = (text: string) => fireEvent.changeText(field(), text)
const remove = () => button('Xóa vĩnh viễn')
const locked = () => (remove().props.accessibilityState as { disabled: boolean }).disabled
const bodies = () => requests.filter((r) => r.route === DELETE).map((r) => r.body as unknown)
const signedIn = async () => { expect(screen).toHavePathname(SCREEN); expect(await storedCookie()).toContain('"minhan"') }

beforeEach(() => {
  jest.useFakeTimers()
  resetPictures()
  on(PREVIEW, () => json({ stories: 0 }))
  on(DELETE, gone)
})

it('đường đi như trang hướng dẫn của web: Tôi, Sửa hồ sơ, Xóa tài khoản', async () => {
  await open('/toi')
  await fireEvent.press(screen.getByRole('link', { name: 'Sửa hồ sơ' }))
  await settle(600)
  expect(screen.getByText('Xóa hẳn tài khoản cùng dữ liệu của bạn. Việc này không hoàn tác được.')).toBeOnTheScreen()
  await press('Xóa tài khoản')
  expect(screen).toHavePathname(SCREEN)
  expect(count(DELETE)).toBe(0)
  await press('Hủy')
  expect(screen).toHavePathname('/toi/ho-so')
})

describe('khi nào được xóa', () => {
  it('nút khóa tới khi email khớp, không tính khoảng trắng và hoa thường; phím Xong của bàn phím cũng theo luật đó', async () => {
    await open(SCREEN)
    expect(locked()).toBe(true)
    for (const wrong of ['', 'minhan', 'minhan@example.co', BINH.email]) {
      await type(wrong)
      expect(locked()).toBe(true)
      await fireEvent.press(remove())
      await fireEvent(field(), 'submitEditing')
    }
    await settle()
    expect(count(DELETE)).toBe(0)
    await type(' MinhAn@Example.com ')
    expect(locked()).toBe(false)
    await fireEvent(field(), 'submitEditing')
    await settle()
    expect(bodies()).toEqual([{ confirmEmail: ' MinhAn@Example.com ' }])
  })

  it('tác giả thấy số truyện bị xóa theo; người không có truyện thì không có dòng đó', async () => {
    on(PREVIEW, () => json({ stories: 3 }))
    await open(SCREEN)
    expect(screen.getByText('3 truyện của bạn cùng mọi chương sẽ bị xóa')).toBeOnTheScreen()
    await screen.unmount()
    on(PREVIEW, () => json({ stories: 0 }))
    await open(SCREEN)
    expect(screen.queryByText(/truyện của bạn/)).toBeNull()
  })

  it('chưa biết số truyện thì nút khóa: đang hỏi, hỏi lỗi; Thử lại', async () => {
    const answer = hold(PREVIEW)
    await open(SCREEN)
    await type(AN.email)
    expect(locked()).toBe(true)
    await fireEvent(field(), 'submitEditing')
    await act(async () => answer(json({}, 403)))
    await settle()
    expect(locked()).toBe(true)
    await fireEvent(field(), 'submitEditing')
    await settle()
    expect(count(DELETE)).toBe(0)
    on(PREVIEW, () => json({ stories: 2 }))
    await press('Thử lại')
    expect(screen.getByText('2 truyện của bạn cùng mọi chương sẽ bị xóa')).toBeOnTheScreen()
    expect(locked()).toBe(false)
  })

  it('trở lại sau khi đăng thêm truyện trên web: hỏi lại số truyện trước khi cho xóa', async () => {
    await open(SCREEN)
    await type(AN.email)
    const answer = hold(PREVIEW)
    await leaveApp(1000)
    expect(locked()).toBe(true)
    await act(async () => answer(json({ stories: 1 })))
    await settle()
    expect(screen.getByText('1 truyện của bạn cùng mọi chương sẽ bị xóa')).toBeOnTheScreen()
    expect(locked()).toBe(false)
  })

  it('quản trị viên: chỉ có lời giải thích, không có nút, ở cả hai màn', async () => {
    as({ role: 'admin' })
    for (const url of ['/toi/ho-so', SCREEN]) {
      await open(url)
      expect(screen.getByText(ADMIN)).toBeOnTheScreen()
      expect(screen.queryByRole('button', { name: /^Xóa/ })).toBeNull()
      expect(screen.queryByLabelText(/^Gõ email/)).toBeNull()
      await screen.unmount()
    }
  })

  it('chạm hai lần, chạm rồi bấm Xong, hoặc mở lại màn khi đang xóa: chỉ gửi một lần', async () => {
    await open('/toi/ho-so')
    await press('Xóa tài khoản')
    const answer = hold(DELETE)
    await type(AN.email)
    const [press1, enter] = [remove().props.onClick as (e: object) => void, field().props.onSubmitEditing as () => void]
    // In the same moment, before the screen can be drawn again with the button locked.
    await act(async () => { press1({}); press1({}); enter() })
    expect(count(DELETE)).toBe(1)
    await back()
    // Longer than a double tap.
    await settle(600)
    await press('Xóa tài khoản')
    await type(AN.email)
    expect(locked()).toBe(true)
    await fireEvent(field(), 'submitEditing')
    await settle()
    expect(count(DELETE)).toBe(1)
    await act(async () => answer(gone()))
    await settle(600)
    expect(screen).toHavePathname('/dang-nhap')
  })
})

describe('xóa xong', () => {
  it('về đăng nhập, báo đã xóa, không gọi thêm máy chủ bằng phiên đã mất', async () => {
    await open(SCREEN)
    await type(AN.email)
    const before = requests.length
    await press('Xóa vĩnh viễn')
    expect(screen).toHavePathname('/dang-nhap')
    expect(screen.getByText(DONE)).toBeOnTheScreen()
    await settle(60_000)
    expect(requests.slice(before).map((r) => r.route)).toEqual([DELETE])
    expect(requests.at(-1)?.cookie).toContain('minhan')
  })

  it('đang nghe một chương: tiếng tắt ngay, máy không còn gì của người đó', async () => {
    const written = jest.spyOn(Storage, 'setItemSync')
    const loaded = [jest.spyOn(Image, 'clearMemoryCache'), jest.spyOn(Image, 'clearDiskCache')]
    await play(1)
    await run(2000)
    expect(heard()).toHaveLength(1)
    // A place that was not sent yet, a picture that was picked, and settings of the reader.
    on(PROGRESS, () => json({}, 503))
    await run(12_000)
    Storage.setItemSync('truyen-reader-text', '{"fontSize":20}')
    await go('/toi/ho-so')
    phone.choice = { width: 400, height: 300 }
    await press('Chọn ảnh')
    expect(phone.files.size).toBe(1)
    const { queries } = currentSession()
    expect(queries.getQueryCache().getAll().length).toBeGreaterThan(0)
    await go(SCREEN)
    await type(AN.email)
    expect(player()).not.toBeNull()
    expect(heard()).toHaveLength(1)

    await press('Xóa vĩnh viễn')
    await run()
    expect(screen).toHavePathname('/dang-nhap')
    expect(heard()).toEqual([])
    expect(live()).toEqual([])
    expect(player()).toBeNull()
    expect(await storedCookie()).toBeNull()
    for (const [key] of jest.mocked(SecureStore.setItemAsync).mock.calls) expect([key, await SecureStore.getItemAsync(key)]).toEqual([key, null])
    const keys = new Set(written.mock.calls.map(([key]) => key))
    expect(keys.size).toBeGreaterThan(1)
    expect([...keys].filter((key) => Storage.getItemSync(key) !== null)).toEqual([])
    expect(phone.files.size).toBe(0)
    expect(loaded.map((clear) => clear.mock.calls.length)).toEqual([1, 1])
    expect([queries.getQueryCache().getAll(), queries.getMutationCache().getAll()]).toEqual([[], []])

    // Nothing that waited goes out, not even as the next person.
    on(PROGRESS, gone)
    const before = requests.length
    await run(60_000)
    expect(requests.slice(before)).toEqual([])
    await changePerson()
    await run(60_000)
    expect(screen.getByText(`Xin chào, ${BINH.name}`)).toBeOnTheScreen()
    expect(count(PROGRESS) - requests.slice(0, before).filter((r) => r.route === PROGRESS).length).toBe(0)
    expect(screen.queryByText(new RegExp(`${AN.name}|${AN.email}`))).toBeNull()
  })
})

describe('xóa không xong', () => {
  it('lỗi mạng: vẫn đăng nhập, báo lỗi, thử lại được', async () => {
    await open(SCREEN)
    await type(AN.email)
    offline()
    await press('Xóa vĩnh viễn')
    expect(screen.getByText(OFFLINE)).toBeOnTheScreen()
    expect(screen.queryByText(DONE)).toBeNull()
    await signedIn()
    expect(field().props.value).toBe(AN.email)
    online()
    await press('Xóa vĩnh viễn')
    expect(screen).toHavePathname('/dang-nhap')
    expect(screen.getByText(DONE)).toBeOnTheScreen()
  })

  it('máy chủ im lặng: hết giờ thì báo, không tự gửi lại', async () => {
    jest.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController()
      setTimeout(() => controller.abort(), ms)
      return controller.signal
    })
    await open(SCREEN)
    await type(AN.email)
    let sent = 0
    jest.mocked(fetch).mockImplementation((_, init) => new Promise((_resolve, reject) => {
      if (init?.method === 'DELETE') sent++
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
    }))
    await press('Xóa vĩnh viễn')
    expect(locked()).toBe(true)
    expect(button('Hủy').props.accessibilityState).toMatchObject({ disabled: true })
    await settle(15_500)
    expect(screen.getByText(OFFLINE)).toBeOnTheScreen()
    expect(locked()).toBe(false)
    await settle(60_000)
    expect(sent).toBe(1)
    await signedIn()
  })

  it('React Query tưởng máy mất mạng: báo lỗi ngay, không giữ lệnh xóa lại để gửi khi có mạng', async () => {
    await open(SCREEN)
    await type(AN.email)
    offline()
    onlineManager.setOnline(false)
    await press('Xóa vĩnh viễn')
    expect(screen.getByText(OFFLINE)).toBeOnTheScreen()
    online()
    await act(async () => onlineManager.setOnline(true))
    await settle(60_000)
    expect(count(DELETE)).toBe(0)
    await signedIn()
  })

  it.each<[string, () => Response, string]>([
    ['email không khớp ở máy chủ', () => json({ error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', fields: { confirmEmail: 'Email không khớp với tài khoản' } } }, 400), 'Email không khớp với tài khoản'],
    ['vừa được làm quản trị', () => json({ error: { code: 'CONFLICT', message: ADMIN } }, 409), ADMIN],
    ['máy chủ lỗi', () => json({}, 500), 'Có lỗi xảy ra, vui lòng thử lại'],
    ['Wi-Fi trả trang đăng nhập của nó', () => new Response('<html>', { status: 200 }), 'Phản hồi máy chủ không hợp lệ'],
  ])('%s: vẫn đăng nhập và thấy lý do', async (_, answer, text) => {
    await open(SCREEN)
    await type(AN.email)
    on(DELETE, answer)
    await press('Xóa vĩnh viễn')
    expect(screen.getByText(text)).toBeOnTheScreen()
    expect(screen.queryByText(DONE)).toBeNull()
    await signedIn()
  })

  it('401: phiên kết thúc như mọi nơi, và nói rõ là chưa biết đã xóa chưa', async () => {
    await open(SCREEN)
    await type(AN.email)
    on(DELETE, unauthenticated)
    await press('Xóa vĩnh viễn')
    expect(screen).toHavePathname('/dang-nhap')
    expect(await storedCookie()).toBeNull()
    expect(screen.getByText(UNSURE)).toBeOnTheScreen()
    expect(screen.queryByText(DONE)).toBeNull()
  })

  it('đã xóa, nhưng một lời gọi khác báo hết phiên trước: vẫn nói là đã xóa', async () => {
    await open('/toi/ho-so')
    await press('Xóa tài khoản')
    await type(AN.email)
    const answer = hold(DELETE)
    await press('Xóa vĩnh viễn')
    on(ME, unauthenticated)
    await leaveApp(1000)
    expect(screen).toHavePathname('/dang-nhap')
    await act(async () => answer(gone()))
    await settle()
    expect(screen.getByText('Tài khoản vừa đăng xuất đã được xóa.')).toBeOnTheScreen()
  })

  describe.each<[string, (answer: { resolve(res: Response): void; reject(error: Error): void }) => void]>([
    ['mất mạng', ({ reject }) => reject(new TypeError('Network request failed'))],
    ['máy chủ lỗi 500', ({ resolve }) => resolve(json({}, 500))],
    ['phiên đã hết', ({ resolve }) => resolve(unauthenticated())],
  ])('phiên hết trước, rồi lệnh xóa không xong (%s)', (_, fail) => {
    /** The answer to the deletion is slow. The person leaves the app and returns, and the profile says that the session is over. */
    async function thrownOut() {
      await open('/toi/ho-so')
      await press('Xóa tài khoản')
      await type(AN.email)
      const answer = Promise.withResolvers<Response>()
      on(DELETE, () => answer.promise)
      await press('Xóa vĩnh viễn')
      on(ME, ({ cookie }) => (cookie?.includes('binh') ? json(BINH) : unauthenticated()))
      await leaveApp(1000)
      expect(screen).toHavePathname('/dang-nhap')
      return async () => { await act(async () => fail(answer)); await settle() }
    }

    it('nói là chưa biết đã xóa chưa', async () => {
      const end = await thrownOut()
      expect(screen.queryByText(UNSURE)).toBeNull()
      await end()
      expect(screen.getByText(UNSURE)).toBeOnTheScreen()
    })

    it('người khác đã đăng nhập: nói rõ là tài khoản vừa đăng xuất, không phải của họ', async () => {
      const end = await thrownOut()
      await changePerson()
      expect(screen.getByText(`Xin chào, ${BINH.name}`)).toBeOnTheScreen()
      await end()
      expect(screen.getByText('Chưa rõ tài khoản vừa đăng xuất đã xóa chưa.')).toBeOnTheScreen()
      expect(screen.queryByText(UNSURE)).toBeNull()
      expect(screen.getByText(`Xin chào, ${BINH.name}`)).toBeOnTheScreen()
    })
  })

  it('rời màn khi đang xóa: lỗi vẫn tới được người dùng', async () => {
    await open('/toi/ho-so')
    await press('Xóa tài khoản')
    await type(AN.email)
    const answer = hold(DELETE)
    await press('Xóa vĩnh viễn')
    await back()
    await act(async () => answer(json({}, 500)))
    await settle()
    expect(screen).toHavePathname('/toi/ho-so')
    expect(screen.getByText('Xóa tài khoản: Có lỗi xảy ra, vui lòng thử lại')).toBeOnTheScreen()
  })
})
