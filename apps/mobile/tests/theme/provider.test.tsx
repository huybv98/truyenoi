import { render, renderHook, act } from '@testing-library/react-native'
import { ACCENTS, ACCENT_KEY, THEME_KEY } from '@truyenoi/api/theme'
import { DeviceEventEmitter } from 'react-native'
import { kv } from '@/api/storage'
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider'
import { TOKENS } from '@/theme/tokens'

// The phone: its own setting, and the app's override on top of it. As the native side does, it reports a change
// only when what the app sees has changed.
const mockPhone = {
  system: 'light',
  override: 'auto',
  scheme: () => (mockPhone.override === 'auto' ? mockPhone.system : mockPhone.override),
  change(next: { system?: string; override?: string }) {
    const before = mockPhone.scheme()
    Object.assign(mockPhone, next)
    const colorScheme = mockPhone.scheme()
    if (colorScheme !== before) DeviceEventEmitter.emit('appearanceChanged', { colorScheme })
  },
}

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => jest.requireActual('react-native/Libraries/Utilities/useColorScheme'))
jest.mock('react-native/Libraries/Utilities/NativeAppearance', () => ({
  __esModule: true,
  default: {
    getColorScheme: () => mockPhone.scheme(),
    setColorScheme: (override: string) => mockPhone.change({ override }),
    addListener: () => {},
    removeListeners: () => {},
  },
}))

const phone = (system: 'light' | 'dark') => act(() => mockPhone.change({ system }))
const open = () => renderHook(() => useTheme(), { wrapper: ThemeProvider })

beforeEach(async () => {
  kv.remove(THEME_KEY)
  kv.remove(ACCENT_KEY)
  await act(() => mockPhone.change({ system: 'light', override: 'auto' }))
})

it('Theo hệ thống đổi theo máy; chọn Tối thì không đổi theo máy', async () => {
  const { result } = await open()
  expect(result.current).toMatchObject({ pref: 'system', dark: false, c: { bg: TOKENS.light.bg } })
  await phone('dark')
  expect(result.current).toMatchObject({ dark: true, c: { bg: TOKENS.dark.bg } })
  await phone('light')
  expect(result.current.dark).toBe(false)

  await act(() => result.current.setPref('dark'))
  expect(result.current).toMatchObject({ pref: 'dark', dark: true })
  // Keyboard and native dialogs follow the app's choice too.
  expect(mockPhone.override).toBe('dark')
  await phone('dark')
  await phone('light')
  expect(result.current.dark).toBe(true)
})

it('chọn Tối rồi quay lại Theo hệ thống thì lại đổi theo máy', async () => {
  const { result } = await open()
  await act(() => result.current.setPref('dark'))
  await act(() => result.current.setPref('system'))
  expect(result.current.dark).toBe(false)
  await phone('dark')
  expect(result.current.dark).toBe(true)
})

it('lựa chọn còn sau khi dựng lại provider; giá trị lưu hỏng về mặc định', async () => {
  const first = await open()
  await act(() => { first.result.current.setPref('dark'); first.result.current.setAccent('amber') })
  await first.unmount()

  const second = await open()
  expect(second.result.current).toMatchObject({
    pref: 'dark', accent: 'amber', dark: true,
    c: { acb: ACCENTS.amber.acb, ac: ACCENTS.amber.acDark, acs: ACCENTS.amber.acsDark },
  })
  await second.unmount()

  kv.set(THEME_KEY, 'sepia')
  kv.set(ACCENT_KEY, 'violet')
  const third = await open()
  expect(third.result.current).toMatchObject({ pref: 'system', accent: 'indigo', dark: false })
})

it('khung hình đầu đã đúng theme đã lưu', async () => {
  kv.set(THEME_KEY, 'dark')
  const seen: boolean[] = []
  const Probe = () => { seen.push(useTheme().dark); return null }
  await render(<ThemeProvider><Probe /></ThemeProvider>)
  expect(seen[0]).toBe(true)
})
