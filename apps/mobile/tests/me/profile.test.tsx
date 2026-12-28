import { AN, BINH, count, hold, json, on, requests } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import type { Me } from '@truyenoi/api/types'
import { leaveApp, settle } from '../lists'
import { back } from '../reader/text-screen'
import { button, open, press } from '../story/screen'
import { phone, read, resetPictures } from './native-pictures'
import { changePerson, FAILED } from './screen'

const ME = 'GET /api/v1/me'
const PATCH = 'PATCH /api/v1/me'
const PRESIGN = 'POST /api/v1/uploads/presign'
// Another host than the server's, as the real storage.
const STORE = 'https://kho.test/avatar/moi.webp'
const PUT = 'PUT /avatar/moi.webp'
const PICTURE = 'https://tep.test/avatar/moi.webp'
const NAME = 'Tên hiển thị'
const WRONG = 'Tên hiển thị dài 2–50 ký tự'

let me: Me
const type = (name: string) => fireEvent.changeText(screen.getByLabelText(NAME), name)
const typed = () => screen.getByLabelText(NAME).props.value as string
const pictures = () => screen.container.queryAll((node) => node.type === 'ViewManagerAdapter_ExpoImage').map((image) => (image.props.source as { uri: string }[])[0].uri)
const sent = (route: string) => requests.filter((r) => r.route === route).map((r) => r.body as unknown)
/** What this screen asked the server and the store, in order. */
const changes = () => requests.map((r) => r.route).filter((route) => !route.startsWith('GET ') && !route.includes('/auth/'))
const puts = () => jest.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'PUT')
const choose = async (size: typeof phone.choice) => { phone.choice = size; await press('Chọn ảnh') }

beforeEach(() => {
  jest.useFakeTimers()
  resetPictures()
  me = AN
  on(ME, ({ cookie }) => json(cookie?.includes('=binh') ? BINH : me))
  on(PATCH, ({ body }) => {
    const { name, avatarKey } = body as { name?: string; avatarKey?: string | null }
    me = { ...me, ...(name && { name }), ...(avatarKey !== undefined && { avatarUrl: avatarKey && PICTURE }) }
    return json(me)
  })
  on(PRESIGN, () => json({ uploadUrl: `${STORE}?chu-ky=1`, key: 'avatar/moi.webp', expiresAt: '2026-12-26T00:15:00.000Z' }))
  on(PUT, () => new Response(null, { status: 200 }))
})

describe('tên hiển thị', () => {
  it('2–50 ký tự; tên sai thì không gửi gì', async () => {
    await open('/toi/ho-so')
    expect(typed()).toBe(AN.name)
    expect(screen.getByLabelText(NAME).props.maxLength).toBe(50)
    for (const name of ['', '  a  ']) {
      await type(name)
      await press('Lưu')
      expect(screen.getByText(WRONG)).toBeOnTheScreen()
    }
    expect(changes()).toEqual([])
    await type('  An mới  ')
    await press('Lưu')
    expect(screen.queryByText(WRONG)).toBeNull()
    expect(sent(PATCH)).toEqual([{ name: 'An mới' }])
    expect(screen.getByText('Đã lưu hồ sơ.')).toBeOnTheScreen()
    expect(typed()).toBe('An mới')
  })

  it('phím Xong trên bàn phím lưu như nút Lưu, và chỉ một lần', async () => {
    await open('/toi/ho-so')
    await type('An mới')
    const answer = hold(PATCH)
    const done = () => fireEvent(screen.getByLabelText(NAME), 'submitEditing')
    await done()
    await settle()
    await done()
    await settle()
    expect(sent(PATCH)).toEqual([{ name: 'An mới' }])
    await act(async () => answer(json({ ...AN, name: 'An mới' })))
    await settle()
    expect(screen.getByText('Đã lưu hồ sơ.')).toBeOnTheScreen()
  })

  it('lưu xong thì cả app thấy tên mới; câu trả lời cũ tới sau không đưa tên cũ trở lại', async () => {
    await open('/toi')
    const older = hold(ME)
    await leaveApp(1000)
    on(ME, () => json(me))
    await fireEvent.press(screen.getByRole('link', { name: 'Sửa hồ sơ' }))
    await settle(100)
    await type('An mới')
    await press('Lưu')
    await act(async () => older(json(AN)))
    await back()
    expect(screen.getByText('Xin chào, An mới')).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'An mới' })).toBeOnTheScreen()
  })

  it.each<[string, () => Response, string]>([
    ['lỗi của ô tên', () => json({ error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', fields: { name: 'Tên này không dùng được' } } }, 400), 'Tên này không dùng được'],
    ['lỗi chung', () => json({}, 500), 'Có lỗi xảy ra, vui lòng thử lại'],
  ])('máy chủ từ chối (%s): báo đúng chỗ, giữ tên đã gõ', async (_, answer, text) => {
    await open('/toi/ho-so')
    on(PATCH, answer)
    await type('An mới')
    await press('Lưu')
    expect(screen.getByText(text)).toBeOnTheScreen()
    expect(screen.queryByText('Đã lưu hồ sơ.')).toBeNull()
    expect(typed()).toBe('An mới')
    expect(count(ME)).toBe(1)
  })

  it('rời màn khi đang lưu: lỗi vẫn tới được người dùng', async () => {
    await open('/toi')
    await fireEvent.press(screen.getByRole('link', { name: 'Sửa hồ sơ' }))
    await settle(100)
    const answer = hold(PATCH)
    await type('An mới')
    await press('Lưu')
    await back()
    await act(async () => answer(json({}, 500)))
    await settle()
    expect(screen.getByText('Có lỗi xảy ra, vui lòng thử lại')).toBeOnTheScreen()
  })
})

describe('ảnh đại diện', () => {
  it('ảnh cắt vuông giữa, 256×256 WebP, tải lên rồi mới lưu cùng tên trong một lần', async () => {
    await open('/toi/ho-so')
    await choose({ width: 400, height: 301 })
    // Seen before it is saved.
    expect(pictures()).toEqual([[...phone.files.keys()][0]])
    expect(changes()).toEqual([])
    await type('An mới')
    await press('Lưu')
    expect(changes()).toEqual([PRESIGN, PUT, PATCH])
    const [[, init]] = puts()
    const bytes = init?.body as unknown as Uint8Array
    expect(read(bytes)).toEqual({ format: 'webp', width: 256, height: 256, cut: { originX: 50, originY: 0, width: 301, height: 301 }, quality: 0.75 })
    expect(sent(PRESIGN)).toEqual([{ kind: 'avatar', contentType: 'image/webp', sizeBytes: bytes.length }])
    expect(sent(PATCH)).toEqual([{ name: 'An mới', avatarKey: 'avatar/moi.webp' }])
    expect(screen.getByText('Đã lưu hồ sơ.')).toBeOnTheScreen()
    expect(pictures()).toEqual([PICTURE])
    await press('Lưu')
    // Saved already: the next save has only the name.
    expect(sent(PATCH)[1]).toEqual({ name: 'An mới' })
    expect(puts()).toHaveLength(1)
  })

  it('ảnh rất lớn, máy chụp nằm nghiêng: chỉ mở ở cỡ nhỏ, vẫn cắt đúng ô vuông giữa của ảnh đã xoay', async () => {
    await open('/toi/ho-so')
    await choose({ width: 16_320, height: 12_240, turned: true })
    await press('Lưu')
    // 200 megapixels would take 800 MB.
    expect(phone.decoded).toEqual([{ width: 1536, height: 2048 }])
    const [[, init]] = puts()
    expect(read(init?.body as unknown as Uint8Array)).toMatchObject({ width: 256, height: 256, cut: { originX: 0, originY: 256, width: 1536, height: 1536 } })
  })

  it('kho ảnh là máy khác: không nhận cookie hay phiên, chỉ loại tệp đã ký', async () => {
    await open('/toi/ho-so')
    await choose({ width: 300, height: 300 })
    await press('Lưu')
    const [[url, init]] = puts()
    expect(String(url)).toBe(`${STORE}?chu-ky=1`)
    expect(Object.fromEntries(new Headers(init?.headers))).toEqual({ 'content-type': 'image/webp' })
    // Without this word the phone adds the cookies it keeps for the host.
    expect(init?.credentials).toBe('omit')
    // The check would see a cookie: the call before it has one.
    expect(requests.find((r) => r.route === PRESIGN)?.cookie).toContain('minhan')
  })

  it.each([
    ['nhẹ dần tới khi vừa 100 KB', (q: number) => (q > 0.5 ? 102_401 : 102_400), 0.45],
    ['mức thứ hai đã vừa', (q: number) => (q > 0.7 ? 150_000 : 60_000), 0.6],
  ])('nén: %s', async (_, weight, quality) => {
    phone.weight = weight
    await open('/toi/ho-so')
    await choose({ width: 3000, height: 4000 })
    await press('Lưu')
    expect(puts().map(([, init]) => read(init?.body as unknown as Uint8Array))).toEqual([expect.objectContaining({ width: 256, height: 256, quality })])
  })

  it.each<[string, () => Response | Promise<Response>, string]>([
    ['kho từ chối', () => new Response('<Error/>', { status: 403 }), 'Tải tệp lên không thành công'],
    ['mất mạng giữa chừng', () => Promise.reject(new TypeError('Network request failed')), 'Không kết nối được máy chủ'],
  ])('tải lên lỗi (%s): không lưu gì, giữ tên đã gõ và ảnh đã chọn, thử lại được', async (_, answer, text) => {
    await open('/toi/ho-so')
    on(PUT, answer)
    await choose({ width: 400, height: 300 })
    const picked = pictures()
    await type('An mới')
    await press('Lưu')
    expect(screen.getByText(text)).toBeOnTheScreen()
    expect(count(PATCH)).toBe(0)
    expect(typed()).toBe('An mới')
    expect(pictures()).toEqual(picked)
    on(PUT, () => new Response(null, { status: 200 }))
    await press('Lưu')
    expect(screen.queryByText(text)).toBeNull()
    expect(sent(PATCH)).toEqual([{ name: 'An mới', avatarKey: 'avatar/moi.webp' }])
  })

  it('ảnh không đọc được: báo, không gửi gì', async () => {
    await open('/toi/ho-so')
    await choose({ width: 400, height: 300 })
    phone.files.clear()
    await press('Lưu')
    expect(screen.getByText('Không đọc được tệp ảnh')).toBeOnTheScreen()
    expect(changes()).toEqual([])
  })

  it('không cắt nhỏ được: báo, và trả lại chỗ nhớ của ảnh lớn', async () => {
    await open('/toi/ho-so')
    await choose({ width: 4000, height: 3000 })
    phone.full = true
    await press('Lưu')
    expect(screen.getByText('Không đọc được tệp ảnh')).toBeOnTheScreen()
    expect(phone.held).toBe(0)
  })

  it('đóng bộ chọn ảnh hoặc bộ chọn hỏng: form giữ nguyên, vẫn dùng được', async () => {
    await open('/toi/ho-so')
    await type('An mới')
    await choose(null)
    expect(screen.queryByText(FAILED)).toBeNull()
    await choose(new Error('no picker'))
    expect(screen.getByText(FAILED)).toBeOnTheScreen()
    expect(typed()).toBe('An mới')
    expect(pictures()).toEqual([])
    await press('Lưu')
    expect(sent(PATCH)).toEqual([{ name: 'An mới' }])
    // Only pictures, and no cropping screen of the phone.
    expect(phone.opened[0]).toEqual({ mediaTypes: ['images'] })
  })

  it('Gỡ ảnh: chỉ có khi đang có ảnh, chỉ gửi việc gỡ', async () => {
    me = { ...AN, avatarUrl: PICTURE }
    await open('/toi/ho-so')
    await press('Gỡ ảnh')
    expect(sent(PATCH)).toEqual([{ avatarKey: null }])
    expect(screen.getByText('Đã gỡ ảnh đại diện.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Gỡ ảnh' })).toBeNull()
    expect(pictures()).toEqual([])
  })

  it('đang lưu: mọi nút khóa', async () => {
    me = { ...AN, avatarUrl: PICTURE }
    await open('/toi/ho-so')
    hold(PATCH)
    await press('Lưu')
    for (const name of ['Lưu', 'Gỡ ảnh', 'Chọn ảnh']) expect(button(name).props.accessibilityState).toMatchObject({ disabled: true })
  })
})

describe('người khác đăng nhập khi ảnh của người trước còn đang đi', () => {
  it('đang tải lên kho: tên và ảnh không vào tài khoản của người sau', async () => {
    await open('/toi/ho-so')
    const store = hold(PUT)
    await choose({ width: 400, height: 300 })
    await type('An mới')
    await press('Lưu')
    await changePerson()
    expect(screen.getByText(`Xin chào, ${BINH.name}`)).toBeOnTheScreen()
    await act(async () => store(new Response(null, { status: 200 })))
    await settle(1000)
    expect(count(PATCH)).toBe(0)
    expect(screen.queryByText(/An mới|Đã lưu/)).toBeNull()
  })

  it('đang làm nhỏ ảnh: không xin chỗ tải lên bằng phiên của người sau', async () => {
    let done = () => {}
    phone.slow = new Promise((resolve) => { done = resolve })
    await open('/toi/ho-so')
    await choose({ width: 400, height: 300 })
    await press('Lưu')
    await changePerson()
    await act(async () => done())
    await settle(1000)
    expect(changes()).toEqual([])
  })
})
