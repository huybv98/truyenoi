import { act, render, screen } from '@testing-library/react-native'
import { Dimensions, StyleSheet } from 'react-native'
import { TOKENS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { Wrapper } from './wrapper'

// The preset's Text does not tell nested text that it is nested; the real one does.
jest.mock('react-native/Libraries/Text/Text', () => jest.requireActual('react-native/Libraries/Text/Text'))

/** The phone's font size setting; Jest's own default is 2. */
const phoneFont = (fontScale: number) => act(() => Dimensions.set({ window: { ...Dimensions.get('window'), fontScale }, screen: Dimensions.get('screen') }))
beforeEach(() => phoneFont(1))

it('Text: phông, màu và cỡ mặc định', async () => {
  await render(<><Text>Mặc định</Text><Text style={{ fontSize: 40 }}>Cỡ riêng</Text></>, { wrapper: Wrapper })
  const text = screen.getByText('Mặc định')
  expect(text).toHaveStyle({ color: TOKENS.light.fg, fontFamily: 'Be Vietnam Pro', fontSize: 16, lineHeight: 24 })
  // The default line height would cut a bigger size.
  expect(screen.getByText('Cỡ riêng')).not.toHaveStyle({ lineHeight: 24 })
})

it('Text: chữ, giãn dòng và giãn chữ cùng phóng theo máy, tối đa 1,3 lần, kể cả khi đổi lúc app đang chạy', async () => {
  await render(
    <>
      <Text>Mặc định</Text>
      <Text>Ngoài <Text style={{ fontWeight: 700 }}>lồng</Text><Text style={{ fontSize: 10 }}>lồng nhỏ</Text></Text>
      <Text style={{ fontSize: 20, lineHeight: 30, letterSpacing: -1 }}>Cỡ riêng</Text>
      <Text allowFontScaling={false} style={{ fontSize: 12 }}>MA</Text>
    </>,
    { wrapper: Wrapper },
  )
  const sizes = (text: string) => {
    const { fontSize, lineHeight, letterSpacing } = StyleSheet.flatten(screen.getByText(text).props.style)
    return [fontSize, lineHeight, letterSpacing]
  }
  for (const [phone, scale] of [[2, 1.3], [1.15, 1.15], [0.85, 0.85]]) {
    await phoneFont(phone)
    expect(sizes('Mặc định')).toEqual([16 * scale, 24 * scale, undefined])
    expect(sizes('Cỡ riêng')).toEqual([20 * scale, 30 * scale, -scale])
    // Nested text without a size takes the outer one, already scaled.
    expect(sizes('lồng')).toEqual([undefined, undefined, undefined])
    expect(sizes('lồng nhỏ')).toEqual([10 * scale, undefined, undefined])
    expect(sizes('MA')).toEqual([12, undefined, undefined])
  }
  // Otherwise the phone scales the sizes a second time. Nested text follows the outer one.
  for (const text of ['Mặc định', 'Cỡ riêng', 'MA']) expect(screen.getByText(text)).toHaveProp('allowFontScaling', false)
})

it('Text: chữ lồng trong chữ giữ cỡ và màu của chữ ngoài', async () => {
  await render(<Text style={{ color: TOKENS.light.mu, fontSize: 12 }}>Chưa có tài khoản? <Text style={{ fontWeight: 700 }}>Đăng ký</Text></Text>, { wrapper: Wrapper })
  const inner = screen.getByText('Đăng ký')
  expect(inner).toHaveStyle({ fontWeight: '700' })
  expect(inner).not.toHaveStyle({ color: TOKENS.light.fg })
  expect(inner).not.toHaveStyle({ fontSize: 16 })
})

it('chừa chỗ cho dấu chồng ở trên và dấu nặng ở dưới, bằng nhau, mà bố cục không đổi', async () => {
  await render(<><Text>Ẩn</Text><Text style={{ marginTop: 4, marginVertical: 6, padding: 2 }}>Ổn</Text><Text>a<Text>b</Text></Text></>, { wrapper: Wrapper })
  expect(screen.getByText('Ẩn')).toHaveStyle({ paddingTop: 8, marginTop: -8, paddingBottom: 8, marginBottom: -8 })
  expect(screen.getByText('Ổn')).toHaveStyle({ paddingTop: 10, marginTop: -4, paddingBottom: 10, marginBottom: -2 })
  expect(screen.getByText('b')).not.toHaveStyle({ paddingTop: 8 })
})
