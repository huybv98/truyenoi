import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useEffect, useState } from 'react'
import { AccessibilityInfo, StyleSheet, type ViewStyle } from 'react-native'
import { Button } from '@/ui/Button'
import { Sheet } from '@/ui/Sheet'
import { TOAST_FAILED, useToast } from '@/ui/Toast'
import { Wrapper, modalOf } from './wrapper'

let toast: ReturnType<typeof useToast>
function Screen() {
  const show = useToast()
  useEffect(() => { toast = show }, [show])
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onPress={() => setOpen(true)}>Mở</Button>
      <Sheet open={open} title="Bảng" onClose={() => setOpen(false)}>{null}</Sheet>
    </>
  )
}
const later = (ms: number) => act(() => { jest.advanceTimersByTime(ms) })

beforeEach(async () => {
  jest.useFakeTimers()
  jest.mocked(AccessibilityInfo.announceForAccessibility).mockClear()
  await render(<Screen />, { wrapper: Wrapper })
})
afterEach(() => jest.useRealTimers())

it('toast hiện 4,5 giây rồi tự mất, và được trình đọc màn hình đọc một lần', async () => {
  await act(() => toast('Đã lưu'))
  expect(screen.getByText('Đã lưu')).toBeOnTheScreen()
  expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(1)
  expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Đã lưu')
  await later(4400)
  expect(screen.getByText('Đã lưu')).toBeOnTheScreen()
  await later(200)
  expect(screen.queryByText('Đã lưu')).toBeNull()
})

// At the largest system size two lines hold about 50 letters, and the toast is the only place that says it.
it('câu dài hiện trọn, không bị cắt ở dòng thứ hai', async () => {
  const text = 'Phiên đã hết. Đăng nhập lại để biết tài khoản đã xóa chưa.'
  await act(() => toast(text, 'error'))
  expect(screen.getByText(text).props.numberOfLines).toBeUndefined()
})

it('tối đa 3 toast, cái cũ nhất nhường chỗ; nút Đóng bỏ đúng cái của nó', async () => {
  for (const text of ['Một', 'Hai', 'Ba', 'Bốn']) await act(() => toast(text))
  expect(screen.queryByText('Một')).toBeNull()
  expect(screen.getAllByRole('button', { name: 'Đóng' })).toHaveLength(3)

  await fireEvent.press(screen.getAllByRole('button', { name: 'Đóng' })[1])
  expect(screen.getByText('Hai')).toBeOnTheScreen()
  expect(screen.queryByText('Ba')).toBeNull()
  expect(screen.getByText('Bốn')).toBeOnTheScreen()
})

it('toast nằm trong Sheet đang mở, về lại màn khi Sheet đóng, không đọc lại', async () => {
  await fireEvent.press(screen.getByText('Mở'))
  await act(() => toast(TOAST_FAILED, 'error'))
  expect(screen.getAllByText('Không thực hiện được. Thử lại sau.')).toHaveLength(1)
  expect(modalOf(screen.getByText(TOAST_FAILED))).not.toBeNull()

  await fireEvent(modalOf(screen.getByLabelText('Bảng'))!, 'requestClose')
  expect(modalOf(screen.getByText(TOAST_FAILED))).toBeNull()
  expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(1)
})

it('toast trong Sheet nằm sát mép trên màn hình, không che nút ở chân bảng; ngoài Sheet nằm trên thanh tab', async () => {
  // The Wrapper's phone has 24 above and below.
  const place = (): ViewStyle => {
    for (let node = screen.getByText('Đã lưu').parent; node; node = node.parent) {
      const style = StyleSheet.flatten(node.props.style as ViewStyle | undefined)
      if (style?.justifyContent?.startsWith('flex-')) return style
    }
    throw new Error('the toast stands in no list')
  }
  await act(() => toast('Đã lưu'))
  expect(place()).toMatchObject({ justifyContent: 'flex-end', paddingBottom: 104 })
  await fireEvent.press(screen.getByText('Mở'))
  expect(place()).toMatchObject({ justifyContent: 'flex-start', paddingTop: 32 })
  expect(place().paddingBottom).toBeUndefined()
})
