import { render, screen } from '@testing-library/react-native'
import { TOKENS } from '@/theme/tokens'
import { Text } from '@/ui/Text'
import { Wrapper } from './wrapper'

// The preset's Text does not tell nested text that it is nested; the real one does.
jest.mock('react-native/Libraries/Text/Text', () => jest.requireActual('react-native/Libraries/Text/Text'))

it('Text: phông, màu và cỡ mặc định; chữ phóng tối đa 1,3 lần', async () => {
  await render(<><Text>Mặc định</Text><Text style={{ fontSize: 40 }}>Cỡ riêng</Text></>, { wrapper: Wrapper })
  const text = screen.getByText('Mặc định')
  expect(text).toHaveStyle({ color: TOKENS.light.fg, fontFamily: 'Be Vietnam Pro', fontSize: 16, lineHeight: 24 })
  expect(text).toHaveProp('maxFontSizeMultiplier', 1.3)
  // The default line height would cut a bigger size.
  expect(screen.getByText('Cỡ riêng')).not.toHaveStyle({ lineHeight: 24 })
})

it('Text: chữ lồng trong chữ giữ cỡ và màu của chữ ngoài', async () => {
  await render(<Text style={{ color: TOKENS.light.mu, fontSize: 12 }}>Chưa có tài khoản? <Text style={{ fontWeight: 700 }}>Đăng ký</Text></Text>, { wrapper: Wrapper })
  const inner = screen.getByText('Đăng ký')
  expect(inner).toHaveStyle({ fontWeight: '700' })
  expect(inner).not.toHaveStyle({ color: TOKENS.light.fg })
  expect(inner).not.toHaveStyle({ fontSize: 16 })
})

it('chừa chỗ phía trên cho dấu chồng của chữ hoa mà bố cục không đổi', async () => {
  await render(<><Text>Ẩn</Text><Text style={{ marginTop: 4, padding: 2 }}>Ổn</Text><Text>a<Text>b</Text></Text></>, { wrapper: Wrapper })
  expect(screen.getByText('Ẩn')).toHaveStyle({ paddingTop: 8, marginTop: -8 })
  expect(screen.getByText('Ổn')).toHaveStyle({ paddingTop: 10, marginTop: -4 })
  expect(screen.getByText('b')).not.toHaveStyle({ paddingTop: 8 })
})
