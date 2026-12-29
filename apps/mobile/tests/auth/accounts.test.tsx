import { AN, BINH, count, hold, json, offline, on, online, requests, session, stored, storedCookie, unauthenticated } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import * as SecureStore from 'expo-secure-store'
import { AccessibilityInfo, StyleSheet, type TextStyle, type ViewStyle } from 'react-native'
import { THEME_KEY } from '@truyenoi/api/theme'
import { currentSession, signOut } from '@/api/auth'
import { kv } from '@/api/storage'
import { leaveApp, settle } from '../lists'
import { appleAccount, asked, build, failed, googleAccount, phone, resetAccounts } from './native-accounts'

const PROVIDERS = 'GET /api/v1/auth-providers'
const SOCIAL = 'POST /api/auth/sign-in/social'
const EMAIL = 'POST /api/auth/sign-in/email'
const GOOGLE = 'Tiếp tục với Google'
const APPLE = 'Tiếp tục với Apple'
const NOT_IN = 'Không đăng nhập được. Thử lại.'
const BLOCKED = 'Email này đã đăng ký bằng mật khẩu nhưng chưa xác nhận. Hãy dùng "Quên mật khẩu" để lấy lại tài khoản rồi thử lại.'
const BANNED = 'Tài khoản này đã bị khóa do vi phạm quy định. Nếu cho là nhầm lẫn, hãy liên hệ quản trị viên.'
const failedWith = (name: string) => `Không đăng nhập được với ${name}. Thử lại, hoặc dùng email và mật khẩu.`

const serve = (google: boolean, apple: boolean) => on(PROVIDERS, () => json({ google, apple }))
const open = async (initialUrl = '/dang-nhap') => { await renderRouter('./app', { initialUrl }); await settle(); expect(screen.getByLabelText('Email')).toBeOnTheScreen() }
const button = (name: string) => screen.queryByRole('button', { name })
/** Apple's button is the phone's own; it tells its presses in its own way. */
const press = (name: string) => (name === APPLE ? fireEvent(button(APPLE)!, 'press') : fireEvent.press(button(name)!))
const tap = async (name: string) => { await press(name); await settle() }
const type = async (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text)
const byEmail = async (email: string) => { await type('Email', email); await type('Mật khẩu', 'mat-khau'); await tap('Đăng nhập') }
const home = (name: string) => expect(screen.getByText(`Xin chào, ${name}`)).toBeOnTheScreen()
const said = () => jest.mocked(AccessibilityInfo.announceForAccessibility).mock.calls.map(([text]) => text)
const bodies = () => requests.filter((r) => r.route === SOCIAL).map((r) => r.body as unknown)
const toSignUp = async () => { await fireEvent.press(screen.getByRole('link', { name: 'Đăng ký' })); await settle(600); expect(screen).toHavePathname('/dang-ky') }
/** Leaves the phone's sheet open until the test answers for the person. */
function waiting<T>(which: 'google' | 'apple') {
  const answer = Promise.withResolvers<T>()
  Object.assign(phone, { [which]: () => answer.promise })
  return { choose: async (value: T) => { await act(async () => answer.resolve(value)); await settle() }, fail: async (code: string) => { await act(async () => answer.reject(failed(code))); await settle() } }
}

beforeEach(() => {
  resetAccounts()
  // Kept from the test before, as in an app that stays open.
  currentSession().queries.clear()
  jest.useFakeTimers()
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
  serve(true, true)
  // The token says who it is, as the server would read it.
  on(SOCIAL, ({ body }) => session((body as unknown as { idToken: { token: string } }).idToken.token.split('-').at(-1)!))
})
afterEach(resetAccounts)

describe('nút nào hiện', () => {
  it.each(['/dang-nhap', '/dang-ky'])('Android, %s: chỉ Google, trên biểu mẫu như web', async (url) => {
    build('android')
    await open(url)
    expect(button(GOOGLE)).toBeEnabled()
    expect(screen.getByText('hoặc')).toBeOnTheScreen()
    expect(button(APPLE)).toBeNull()
    expect(screen.queryByText(/Ẩn email/)).toBeNull()
  })

  it.each([[true, true], [true, false], [false, true], [false, false]])('iPhone, máy chủ nhận Google %s, Apple %s: cả hai nút hoặc không nút nào', async (google, apple) => {
    build('ios')
    serve(google, apple)
    await open()
    const both = google && apple
    expect([button(APPLE), button(GOOGLE)].map((found) => found !== null)).toEqual([both, both])
    expect(screen.queryByText('Chọn "Ẩn email" khi tiếp tục với Apple sẽ tạo một tài khoản mới, không vào tài khoản bạn đang có.') !== null).toBe(both)
    expect(screen.queryByText('hoặc') !== null).toBe(both)
  })

  it.each<[string, 'ios' | 'android', { web?: string; ios?: string }]>([
    ['Android không có mã', 'android', {}],
    ['Android chỉ có mã iPhone', 'android', { ios: '1-ios.apps.googleusercontent.com' }],
    ['iPhone không có mã', 'ios', {}],
    ['iPhone thiếu mã iPhone', 'ios', { web: '1-web.apps.googleusercontent.com' }],
    ['iPhone thiếu mã web', 'ios', { ios: '1-ios.apps.googleusercontent.com' }],
  ])('%s: như bản hôm nay, không hỏi máy chủ, không đụng tới thư viện', async (_, os, ids) => {
    build(os, ids)
    await open()
    expect(screen.queryByText(/Google|Apple|hoặc|Ẩn email/, { includeHiddenElements: true })).toBeNull()
    expect(requests).toEqual([])
    await byEmail(AN.email)
    home('Minh An')
    await act(async () => { await signOut() })
    await settle()
    expect(count(PROVIDERS)).toBe(0)
    expect(phone.calls).toEqual([])
  })

  it('máy chủ chưa trả lời: biểu mẫu dùng được ngay, và có sẵn chỗ cho nút để ô đang gõ không bị đẩy đi', async () => {
    build('android')
    const answer = hold(PROVIDERS)
    await open()
    expect(button(GOOGLE)).toBeNull()
    await type('Email', 'dang-go')
    // The same views stand there unseen, so nothing moves when they show. They cannot be pressed.
    const room = screen.getByRole('button', { name: GOOGLE, includeHiddenElements: true })
    await fireEvent.press(room)
    await settle()
    expect(phone.calls).toEqual([])
    await act(async () => answer(json({ google: true, apple: false })))
    await settle()
    expect(button(GOOGLE)).toBe(room)
    expect(screen.getByLabelText('Email').props.value).toBe('dang-go')
  })

  // https://developers.google.com/identity/branding-guidelines
  it.each([
    ['light', '#FFFFFF', '#747775', '#1F1F1F'],
    ['dark', '#131314', '#8E918F', '#E3E3E3'],
  ])('nút Google theo đúng màu của Google, giao diện %s', async (theme, backgroundColor, borderColor, color) => {
    kv.set(THEME_KEY, theme)
    try {
      build('android')
      await open()
      expect(StyleSheet.flatten(button(GOOGLE)!.props.style as ViewStyle)).toMatchObject({ backgroundColor, borderColor, borderWidth: 1 })
      expect(StyleSheet.flatten(screen.getByText(GOOGLE).props.style as TextStyle)).toMatchObject({ color, fontWeight: 500 })
    } finally { kv.remove(THEME_KEY) }
  })

  it('đăng nhập bằng email khi máy chủ còn chưa trả lời về nút', async () => {
    build('android')
    hold(PROVIDERS)
    await open()
    await byEmail(AN.email)
    home('Minh An')
  })

  it.each<[string, () => void]>([
    ['máy chủ cũ', () => on(PROVIDERS, () => json({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy' } }, 404))],
    ['trả lời không đọc được', () => on(PROVIDERS, () => json({ google: 'yes' }))],
    ['mất mạng', offline],
  ])('%s: không nút, không báo lỗi; mở lại app khi đã được thì có nút', async (_, fail) => {
    build('android')
    fail()
    await open()
    await settle(60_000)
    expect(button(GOOGLE)).toBeNull()
    expect(said()).toEqual([])
    online()
    serve(true, false)
    await leaveApp(1000)
    expect(button(GOOGLE)).toBeEnabled()
  })

  it('đăng nhập email không được thì nút không biến mất trong lúc hỏi lại', async () => {
    build('android')
    await open()
    on(EMAIL, () => json({ code: 'INVALID_EMAIL_OR_PASSWORD', message: '' }, 401))
    hold(PROVIDERS)
    await byEmail(AN.email)
    expect(screen.getByText('Email hoặc mật khẩu không đúng.')).toBeOnTheScreen()
    expect(button(GOOGLE)).toBeEnabled()
  })
})

describe.each([[GOOGLE, 'google', 'Google'], [APPLE, 'apple', 'Apple']] as const)('%s', (name, provider, brand) => {
  beforeEach(() => build('ios'))

  it('vào app như đăng nhập bằng email', async () => {
    await open()
    await tap(name)
    home('Bình')
    expect(await storedCookie()).toContain('"binh"')
    expect(bodies()).toEqual([{ provider, idToken: expect.objectContaining({ token: `${provider}-token-binh` }) }])
    expect(said()).toEqual([])
  })

  it('bấm hủy: không gửi gì, không báo gì, biểu mẫu còn nguyên và bấm lại được', async () => {
    await open()
    await type('Email', 'dang-go')
    const cancel = async () => { throw failed(provider === 'google' ? '12501' : 'ERR_REQUEST_CANCELED') }
    Object.assign(phone, { [provider]: cancel })
    await tap(name)
    expect(bodies()).toEqual([])
    expect(said()).toEqual([])
    expect(screen.queryByText(/Không|chưa/)).toBeNull()
    expect(screen.getByLabelText('Email').props.value).toBe('dang-go')
    resetAnswer()
    await tap(name)
    home('Bình')
  })
  const resetAnswer = () => { phone.google = async () => googleAccount('binh'); phone.apple = async () => appleAccount('binh') }

  it.each<[string, () => Response, string]>([
    ['email đã có tài khoản chưa xác nhận', () => json({ code: 'ACCOUNT_LINK_REQUIRES_VERIFIED_EMAIL', message: BLOCKED }, 401), BLOCKED],
    ['tài khoản bị khóa', () => json({ code: 'ACCOUNT_BANNED', message: BANNED }, 403), BANNED],
    ['token bị từ chối', () => json({ code: 'INVALID_TOKEN', message: 'Invalid token' }, 401), failedWith(brand)],
    ['máy chủ không có khóa', () => json({ code: 'PROVIDER_NOT_FOUND', message: 'Provider not found' }, 404), failedWith(brand)],
    ['lỗi khác', () => json({ code: 'OAUTH_LINK_ERROR', message: 'account not linked' }, 401), failedWith(brand)],
    ['thử quá nhiều lần', () => json({ message: 'Too many requests.' }, 429), 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.'],
    ['máy chủ lỗi', () => new Response('<html>', { status: 502 }), 'Có lỗi xảy ra, vui lòng thử lại'],
    ['nhận mà không kèm phiên', () => json({ ok: true }), NOT_IN],
  ])('%s: một dòng tiếng Việt trên biểu mẫu, đọc cho trình đọc màn hình', async (_, answer, text) => {
    on(SOCIAL, answer)
    await open()
    await tap(name)
    expect(screen.getByText(text)).toBeOnTheScreen()
    expect(said()).toEqual([text])
    expect(screen.queryByText(/[Tt]oken|linked|Provider/)).toBeNull()
    expect(button('Đăng nhập')).toBeEnabled()
    expect(await storedCookie()).toBeNull()
  })

  it('mất mạng sau khi chọn tài khoản', async () => {
    await open()
    offline()
    await tap(name)
    expect(screen.getByText('Không kết nối được máy chủ')).toBeOnTheScreen()
  })

  it('đang chờ thì cả biểu mẫu khóa, không gửi hai lần', async () => {
    const sheet = waiting<unknown>(provider)
    await open()
    await type('Email', AN.email)
    await type('Mật khẩu', 'mat-khau')
    await tap(name)
    expect(button(name)).toBeBusy()
    expect(button(name)).toBeDisabled()
    const other = provider === 'google' ? APPLE : GOOGLE
    expect(button(other)).toBeDisabled()
    expect(button(other)).not.toBeBusy()
    expect(button('Đăng nhập')).toBeDisabled()
    await fireEvent(screen.getByLabelText('Mật khẩu'), 'submitEditing')
    await press(name)
    await settle()
    expect(count(EMAIL)).toBe(0)
    expect(asked(provider)).toHaveLength(1)
    await sheet.choose(provider === 'google' ? googleAccount('binh') : appleAccount('binh'))
    home('Bình')
  })

  it('token, mã và email không vào nhật ký', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) => jest.spyOn(console, level))
    await open()
    Object.assign(phone, { [provider]: async () => { throw failed('-1') } })
    await tap(name)
    resetAnswer()
    on(SOCIAL, () => json({ code: 'INVALID_TOKEN', message: '' }, 401))
    await tap(name)
    offline()
    await tap(name)
    expect(logs.flatMap((log) => log.mock.calls)).toEqual([])
  })

  describe('câu trả lời tới muộn', () => {
    const chosen = () => (provider === 'google' ? googleAccount('binh') : appleAccount('binh'))

    it('đã rời màn trước khi chọn tài khoản: không gửi, không đưa ai vào, không báo gì', async () => {
      const sheet = waiting<unknown>(provider)
      await open()
      await tap(name)
      await toSignUp()
      await sheet.choose(chosen())
      expect(bodies()).toEqual([])
      expect(screen).toHavePathname('/dang-ky')
      expect(await storedCookie()).toBeNull()
    })

    it('đã rời màn rồi khung của máy báo lỗi: không báo gì', async () => {
      const sheet = waiting<unknown>(provider)
      await open()
      await tap(name)
      await toSignUp()
      await sheet.fail('-1')
      expect(said()).toEqual([])
    })

    it('đã vào bằng tài khoản khác trước khi chọn: người đó ở lại', async () => {
      const sheet = waiting<unknown>(provider)
      await open()
      await tap(name)
      await toSignUp()
      for (const [label, text] of [['Tên hiển thị', AN.name], ['Email', AN.email], ['Mật khẩu', 'mat-khau']]) await type(label, text)
      await tap('Đăng ký')
      home('Minh An')
      await sheet.choose(chosen())
      home('Minh An')
      expect(bodies()).toEqual([])
      expect(await storedCookie()).toContain('"minhan"')
    })

    it('đang vào bằng tài khoản khác, máy chủ chưa trả lời: lần đó không bị bỏ', async () => {
      const sheet = waiting<unknown>(provider)
      await open()
      await tap(name)
      await toSignUp()
      const answer = hold('POST /api/auth/sign-up/email')
      for (const [label, text] of [['Tên hiển thị', AN.name], ['Email', AN.email], ['Mật khẩu', 'mat-khau']]) await type(label, text)
      await tap('Đăng ký')
      await sheet.choose(chosen())
      await act(async () => answer(session('minhan')))
      await settle()
      home('Minh An')
      expect(bodies()).toEqual([])
    })

    it('đang vào bằng tài khoản khác rồi quay lại đúng màn này: lần đó cũng không bị bỏ', async () => {
      const sheet = waiting<unknown>(provider)
      await open()
      await tap(name)
      await toSignUp()
      const answer = hold('POST /api/auth/sign-up/email')
      for (const [label, text] of [['Tên hiển thị', AN.name], ['Email', AN.email], ['Mật khẩu', 'mat-khau']]) await type(label, text)
      await tap('Đăng ký')
      await fireEvent.press(screen.getByRole('link', { name: 'Đăng nhập' }))
      await settle(600)
      expect(screen).toHavePathname('/dang-nhap')
      await sheet.choose(chosen())
      expect(bodies()).toEqual([])
      await act(async () => answer(session('minhan')))
      await settle()
      home('Minh An')
    })

    it('máy chủ trả lời sau khi người khác đã vào: người đó ở lại, cookie của họ còn nguyên', async () => {
      const answer = hold(SOCIAL)
      await open()
      await tap(name)
      expect(bodies()).toHaveLength(1)
      await toSignUp()
      for (const [label, text] of [['Tên hiển thị', AN.name], ['Email', AN.email], ['Mật khẩu', 'mat-khau']]) await type(label, text)
      await tap('Đăng ký')
      home('Minh An')
      await act(async () => answer(session('binh')))
      await settle()
      home('Minh An')
      expect(await storedCookie()).toContain('"minhan"')
      expect(screen.queryByText(/Bình/)).toBeNull()
    })

    it('phiên cũ trong máy đọc lại được khi khung còn mở: người cũ ở lại', async () => {
      await stored('minhan')
      const read = jest.mocked(SecureStore.getItemAsync)
      const works = read.getMockImplementation()!
      read.mockRejectedValue(new Error('Keystore'))
      try {
        await open()
        const sheet = waiting<unknown>(provider)
        await tap(name)
        read.mockImplementation(works)
        await leaveApp(1000)
        home('Minh An')
        await sheet.choose(chosen())
        home('Minh An')
        expect(bodies()).toEqual([])
        expect(await storedCookie()).toContain('"minhan"')
      } finally { read.mockImplementation(works) }
    })
  })
})

describe('Google', () => {
  beforeEach(() => build('android'))

  it('gửi idToken không kèm nonce; thư viện nhận đúng hai mã của bản build', async () => {
    await open()
    await tap(GOOGLE)
    expect(bodies()).toEqual([{ provider: 'google', idToken: { token: 'google-token-binh' } }])
    expect(asked('configure')[0]).toEqual({ webClientId: '1-web.apps.googleusercontent.com', iosClientId: '1-ios.apps.googleusercontent.com' })
  })

  it.each<[string, () => void, string]>([
    ['máy không có Google Play', () => { phone.playServices = false }, 'Máy này không có Dịch vụ Google Play, hoặc bản đang có đã cũ. Hãy dùng email và mật khẩu.'],
    ['không có mạng', () => { phone.google = async () => { throw failed('7') } }, 'Không kết nối được với Google. Kiểm tra mạng rồi thử lại.'],
    ['không có mạng, iPhone', () => { phone.google = async () => { throw failed('-1009') } }, 'Không kết nối được với Google. Kiểm tra mạng rồi thử lại.'],
    // What the owner sees when the signing key is not registered (README.md).
    ['khóa ký chưa khai báo', () => { phone.google = async () => { throw failed('10') } }, `${failedWith('Google')} (mã 10)`],
    ['Google không đưa token', () => { phone.google = async () => ({ ...googleAccount('binh'), idToken: null }) }, failedWith('Google')],
  ])('%s: một dòng trên biểu mẫu, không gửi gì', async (_, fail, text) => {
    fail()
    await open()
    await tap(GOOGLE)
    expect(screen.getByText(text)).toBeOnTheScreen()
    expect(said()).toEqual([text])
    expect(bodies()).toEqual([])
    expect(button(GOOGLE)).toBeEnabled()
  })

  it.each<[string, () => Response]>([
    ['máy chủ từ chối', () => json({ code: 'INVALID_TOKEN', message: '' }, 401)],
    ['vào được', () => session('binh')],
  ])('%s: Google không giữ tài khoản vừa chọn trong app', async (_, answer) => {
    on(SOCIAL, answer)
    await open()
    await tap(GOOGLE)
    expect(phone.kept).toBeNull()
  })

  it('bỏ dở rồi chọn: Google cũng không giữ tài khoản đó', async () => {
    const sheet = waiting(('google'))
    await open()
    await tap(GOOGLE)
    await toSignUp()
    await sheet.choose(googleAccount('binh'))
    expect(phone.kept).toBeNull()
  })

  describe('đăng xuất', () => {
    const leave = async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Tôi' }))
      await settle()
      await tap('Đăng xuất')
    }

    it('mở app khi đã đăng nhập từ trước rồi đăng xuất: người sau được Google hỏi tài khoản', async () => {
      await stored('minhan')
      // Left by a sign-out of Google's that failed then.
      phone.kept = googleAccount('minhan')
      await renderRouter('./app')
      await settle()
      home('Minh An')
      await leave()
      expect(phone.kept).toBeNull()
      await tap(GOOGLE)
      home('Bình')
    })

    it('phiên hết ở máy chủ cũng vậy', async () => {
      await stored('minhan')
      phone.kept = googleAccount('minhan')
      on('GET /api/v1/me', unauthenticated)
      await open()
      expect(phone.kept).toBeNull()
    })

    it.each<[string, () => Promise<null>]>([
      ['báo lỗi', async () => { throw failed('8') }],
      ['không trả lời', () => new Promise(() => {})],
    ])('Google %s: vẫn ra ngay, và người khác vào được', async (_, answer) => {
      await stored('minhan')
      phone.signOutGoogle = answer
      await renderRouter('./app')
      await settle()
      await leave()
      expect(asked('signOutGoogle')).toHaveLength(1)
      expect(screen).toHavePathname('/dang-nhap')
      expect(await storedCookie()).toBeNull()
      await tap(GOOGLE)
      home(BINH.name)
    })
  })
})

describe('Apple', () => {
  const HASH = /^[0-9a-f]{64}$/
  beforeEach(() => build('ios'))

  it('Apple nhận bản băm, máy chủ nhận bản gốc; mỗi lần một nonce mới', async () => {
    on(SOCIAL, () => json({ code: 'INVALID_TOKEN', message: '' }, 401))
    await open()
    await tap(APPLE)
    await tap(APPLE)
    const given = asked('apple') as { nonce: string; requestedScopes: number[] }[]
    const sent = bodies() as { idToken: { nonce: string } }[]
    const { createHash } = jest.requireActual<{ createHash(name: string): { update(text: string): { digest(as: 'hex'): string } } }>('node:crypto')
    given.forEach(({ nonce, requestedScopes }, i) => {
      expect(nonce).toMatch(HASH)
      expect(nonce).toBe(createHash('sha256').update(sent[i].idToken.nonce).digest('hex'))
      expect(requestedScopes).toEqual([0, 1])
    })
    expect(new Set(sent.map(({ idToken }) => idToken.nonce)).size).toBe(2)
  })

  it('tên chỉ tới một lần: gửi ngay, họ trước tên sau; lần sau không có tên thì không gửi', async () => {
    on(SOCIAL, () => json({ code: 'INVALID_TOKEN', message: '' }, 401))
    await open()
    phone.apple = async () => appleAccount('binh', { familyName: 'Nguyễn', middleName: 'Thái', givenName: 'Bình', namePrefix: null, nameSuffix: null, nickname: null })
    await tap(APPLE)
    phone.apple = async () => appleAccount('binh', { familyName: null, middleName: null, givenName: null, namePrefix: null, nameSuffix: null, nickname: null })
    await tap(APPLE)
    expect(bodies()).toEqual([
      { provider: 'apple', idToken: { token: 'apple-token-binh', nonce: expect.any(String), user: { name: { firstName: 'Nguyễn Thái Bình' } } } },
      { provider: 'apple', idToken: { token: 'apple-token-binh', nonce: expect.any(String) } },
    ])
  })

  it('máy chưa đăng nhập Tài khoản Apple: nói phải làm gì', async () => {
    phone.apple = async () => { throw failed('ERR_REQUEST_UNKNOWN') }
    await open()
    await tap(APPLE)
    expect(screen.getByText('Apple chưa xác nhận. Kiểm tra máy đã đăng nhập Tài khoản Apple trong Cài đặt chưa, rồi thử lại.')).toBeOnTheScreen()
    expect(bodies()).toEqual([])
  })
})
