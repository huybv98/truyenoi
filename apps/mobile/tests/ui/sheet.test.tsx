import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, type ViewStyle } from 'react-native'
import { createGestureController } from 'react-native-gesture-handler/jest-utils'
import { Sheet } from '@/ui/Sheet'
import { Text } from '@/ui/Text'
import { reduceMotion } from './motion'
import { Wrapper, modalOf } from './wrapper'

const show = async (open = true) => {
  const onClose = jest.fn()
  await render(<Sheet open={open} title="Bộ lọc" onClose={onClose}><Text>Nội dung</Text></Sheet>, { wrapper: Wrapper })
  return onClose
}

it('Sheet: nút Back của Android và chạm nền đóng nó; tiêu đề là accessibilityLabel', async () => {
  const onClose = await show()
  expect(screen.getByRole('header', { name: 'Bộ lọc' })).toBeOnTheScreen()
  expect(screen.getByLabelText('Bộ lọc')).toContainElement(screen.getByText('Nội dung'))

  await fireEvent(modalOf(screen.getByLabelText('Bộ lọc'))!, 'requestClose')
  expect(onClose).toHaveBeenCalledTimes(1)
  await fireEvent.press(screen.getByTestId('sheet-backdrop', { includeHiddenElements: true }))
  expect(onClose).toHaveBeenCalledTimes(2)
  await fireEvent.press(screen.getByRole('button', { name: 'Đóng' }))
  expect(onClose).toHaveBeenCalledTimes(3)
})

it('Sheet: chạm nội dung không đóng; đang đóng thì không có gì trên màn', async () => {
  const onClose = await show()
  await fireEvent.press(screen.getByText('Nội dung'))
  expect(onClose).not.toHaveBeenCalled()
  await screen.unmount()

  await show(false)
  expect(screen.queryByText('Nội dung', { includeHiddenElements: true })).toBeNull()
})

it('Sheet: kéo xuống đủ xa hoặc vuốt nhanh thì đóng, kéo ít thì không', async () => {
  const onClose = await show()
  const drag = (translationY: number, velocityY: number) => act(() => {
    const pan = createGestureController('sheet-drag')
    pan.begin()
    pan.activate()
    pan.update({ translationY, velocityY })
    pan.end({ translationY, velocityY })
  })
  await drag(40, 0)
  await drag(-200, -900)
  expect(onClose).not.toHaveBeenCalled()
  await drag(160, 0)
  expect(onClose).toHaveBeenCalledTimes(1)
  await drag(40, 900)
  expect(onClose).toHaveBeenCalledTimes(2)
})

it('Sheet: máy hủy cú kéo giữa chừng, dù đã kéo xa: không đóng, chữ đang gõ còn đó', async () => {
  const onClose = await show()
  await act(() => {
    const pan = createGestureController('sheet-drag')
    pan.begin()
    pan.activate()
    pan.update({ translationY: 160, velocityY: 900 })
    pan.cancel({ translationY: 160, velocityY: 900 })
  })
  expect(onClose).not.toHaveBeenCalled()
})

it('Sheet: danh sách tự cuộn không nằm trong ScrollView và luôn có đủ chiều cao của bảng', async () => {
  const heightOf = () => StyleSheet.flatten(screen.getByLabelText('Mục lục').props.style as ViewStyle)?.height
  const inside = <Text>Danh sách</Text>
  await render(<Sheet open title="Mục lục" onClose={() => {}} list>{inside}</Sheet>, { wrapper: Wrapper })
  // A list has no height of its own: in a sheet as high as its content it would not be seen.
  expect(heightOf()).toBeGreaterThan(0)
  expect(screen.queryByTestId('sheet-scroll')).toBeNull()
  await screen.unmount()
  await render(<Sheet open title="Mục lục" onClose={() => {}}>{inside}</Sheet>, { wrapper: Wrapper })
  expect(heightOf()).toBeUndefined()
  expect(screen.getByTestId('sheet-scroll')).toContainElement(screen.getByText('Danh sách'))
})

it('Sheet: bật hay tắt giảm chuyển động khi app đang mở có tác dụng ngay', async () => {
  await show()
  const animation = () => modalOf(screen.getByLabelText('Bộ lọc'))!.props.animationType as string
  expect(animation()).toBe('fade')
  await reduceMotion(true)
  expect(animation()).toBe('none')
  await reduceMotion(false)
  expect(animation()).toBe('fade')
})
