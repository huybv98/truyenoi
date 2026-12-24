import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { XIcon } from 'phosphor-react-native/src/icons/X'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { ErrorState } from '@/ui/ErrorState'
import { Input } from '@/ui/Input'
import { Wrapper } from './wrapper'

it('Button: đang bận hoặc bị khóa thì không bấm được và trình đọc màn hình biết', async () => {
  const onPress = jest.fn()
  await render(<><Button busy onPress={onPress}>Đăng nhập</Button><Button size="icon" icon={XIcon} accessibilityLabel="Bỏ" disabled onPress={onPress} /></>, { wrapper: Wrapper })
  const busy = screen.getByRole('button', { name: 'Đăng nhập' })
  expect(busy).toBeBusy()
  expect(busy).toBeDisabled()
  // Android replaces a missing label by the word "busy" alone.
  expect(busy.props.accessibilityLabel).toBe('Đăng nhập')
  await fireEvent.press(busy)
  await fireEvent.press(screen.getByRole('button', { name: 'Bỏ' }))
  expect(onPress).not.toHaveBeenCalled()
})

it('Chip bỏ được đọc là "Bỏ …"; chip chọn được báo đang chọn', async () => {
  await render(<><Chip selected removable onPress={() => {}}>Tiên hiệp</Chip><Chip selected onPress={() => {}}>Mới nhất</Chip></>, { wrapper: Wrapper })
  // It only looks chosen: "Bỏ Tiên hiệp, đang chọn" would say the opposite of what a tap does.
  expect(screen.getByRole('button', { name: 'Bỏ Tiên hiệp' })).not.toBeSelected()
  expect(screen.getByRole('button', { name: 'Mới nhất' })).toBeSelected()
})

it('Input: nhãn gắn với ô, lỗi hiện dưới ô và được đọc', async () => {
  const onChangeText = jest.fn()
  await render(<Input label="Email" error="Email không hợp lệ." onChangeText={onChangeText} />, { wrapper: Wrapper })
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@b.vn')
  expect(onChangeText).toHaveBeenCalledWith('a@b.vn')
  expect(screen.getByText('Email không hợp lệ.')).toBeOnTheScreen()
  expect(screen.getByLabelText('Email')).toHaveProp('accessibilityHint', 'Email không hợp lệ.')
  expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Email không hợp lệ.')
})

it('Input: nhãn ẩn vẫn được đọc', async () => {
  await render(<Input label="Tìm theo từ khóa" labelHidden />, { wrapper: Wrapper })
  expect(screen.getByLabelText('Tìm theo từ khóa')).toBeOnTheScreen()
  expect(screen.queryByText('Tìm theo từ khóa')).toBeNull()
})

it('ErrorState: Thử lại gọi một lần, đang kết nối thì khóa, còn lỗi thì báo', async () => {
  jest.useFakeTimers()
  const onRetry = jest.fn()
  await render(<ErrorState onRetry={onRetry} />, { wrapper: Wrapper })
  expect(screen.getByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }))
  const trying = screen.getByRole('button', { name: 'Đang kết nối' })
  expect(trying.props.accessibilityLabel).toBe('Đang kết nối')
  await fireEvent.press(trying)
  expect(onRetry).toHaveBeenCalledTimes(1)

  await act(() => { jest.advanceTimersByTime(1500) })
  expect(screen.getByText('Vẫn chưa kết nối được.')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }))
  expect(onRetry).toHaveBeenCalledTimes(2)
  jest.useRealTimers()
})

it('Avatar: có ảnh thì hiện ảnh, không thì chữ đầu của tên; không đọc lặp tên', async () => {
  const view = await render(<Avatar name="Minh Anh" url={null} size={34} />, { wrapper: Wrapper })
  expect(screen.getByText('MA', { includeHiddenElements: true })).toBeOnTheScreen()
  expect(screen.queryByText('MA')).toBeNull()
  await view.rerender(<Avatar name="Minh Anh" url="https://x.vn/a.jpg" size={34} />)
  expect(screen.queryByText('MA', { includeHiddenElements: true })).toBeNull()
})
