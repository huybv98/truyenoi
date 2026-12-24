import { fireEvent, render, screen } from '@testing-library/react-native'
import { Segmented } from '@/ui/Segmented'
import { Wrapper } from './wrapper'

it('Segmented: mục đang chọn có accessibilityState.selected', async () => {
  const onChange = jest.fn()
  await render(
    <Segmented label="Chế độ" value="dark" onChange={onChange}
      options={[{ value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }, { value: 'system', label: 'Theo hệ thống' }]} />,
    { wrapper: Wrapper },
  )
  expect(screen.getByLabelText('Chế độ')).toContainElement(screen.getByText('Sáng'))
  expect(screen.getByRole('button', { name: 'Tối' })).toBeSelected()
  expect(screen.getByRole('button', { name: 'Sáng' })).not.toBeSelected()
  expect(screen.getAllByRole('button', { selected: true })).toHaveLength(1)

  await fireEvent.press(screen.getByText('Theo hệ thống'))
  expect(onChange).toHaveBeenCalledWith('system')
})
