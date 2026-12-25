import { on } from '../server'
import { fireEvent, screen } from '@testing-library/react-native'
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

  // The page ends where the keyboard begins; the room for the phone's own bar lies behind the keyboard.
  await fireEvent(page, 'layout', { persist: () => {}, nativeEvent: { layout: { x: 0, y: 81, width: 360, height: 559 } } })
  expect(styleOf(page).paddingBottom).toBe(0)
})
