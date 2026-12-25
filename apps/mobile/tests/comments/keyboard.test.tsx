import { on } from '../server'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { DeviceEventEmitter } from 'react-native'
import { button, open, press, serve } from '../story/screen'
import { ALL, around, field, LIST, listOf, many, onlyFieldShrinks, refuse, SEND, styleOf, type Node } from './screen'

it('ô nhập nằm trong KeyboardAvoidingView, tối đa 5 dòng rồi cuộn; nút Gửi luôn hiện', async () => {
  serve()
  on(LIST, listOf(many(25)))
  on(SEND, refuse(400, 'Bạn vừa gửi nội dung này, hãy viết nội dung khác'))
  await open(ALL)
  // With everything that can stand around the field.
  await fireEvent.press(screen.getAllByRole('button', { name: 'Trả lời' })[0])
  await fireEvent.changeText(field(), 'x'.repeat(1900))
  await press('Gửi')
  const input = field()
  const { maxHeight, paddingVertical } = styleOf(input) as { maxHeight: number; paddingVertical: number }
  expect(input.props.accessibilityLabel).toBe('Viết bình luận')
  expect(input.props.multiline).toBe(true)
  expect(input.props.scrollEnabled).not.toBe(false)
  // Jest's phone has the largest text, which counts 1.3 times.
  expect(maxHeight - 2 * paddingVertical).toBe(5 * 24 * 1.3)

  // The list gives way first, down to nothing; then the field, down to one line, and never the rest of the bar.
  const list = screen.getByTestId('comments') as Node
  expect(styleOf(list)).toMatchObject({ flex: 1 })
  const root = screen.root as Node
  const page = around(list, root).find((view) => around(input as Node, root).includes(view))!
  expect(onlyFieldShrinks(page)).toBe(true)
  expect(styleOf(input).minHeight).toBe(44)
  // Beside the last line of the field, not below it.
  expect(styleOf(button('Gửi')).alignSelf).toBe('flex-end')

  // A phone of 640 dp with a button bar of 48; the page stands below a header of 81.
  await fireEvent(root, 'insetsChange', { nativeEvent: { insets: { top: 24, right: 0, bottom: 48, left: 0 }, frame: { x: 0, y: 0, width: 360, height: 640 } } })
  await fireEvent(page, 'layout', { persist: () => {}, nativeEvent: { layout: { x: 0, y: 81, width: 360, height: 559 } } })
  expect(styleOf(page).paddingBottom).toBe(0)
  // The keyboard covers 300 from below. The page gives up 252 of them: the bar's own room for the buttons lies behind it.
  await act(async () => { DeviceEventEmitter.emit('keyboardWillShow', { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: 340, width: 360, height: 300 } }) })
  expect(styleOf(page).paddingBottom).toBe(252)
  const bar = around(input as Node, page).at(-1)!
  expect(styleOf(bar).paddingBottom).toBe(48 + 10)
})
