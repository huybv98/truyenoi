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

it('Segmented: mỗi mục có chỗ theo chữ của nó rồi mới chia phần còn lại, và co lại được khi chữ to', async () => {
  await render(
    <Segmented label="Loại truyện" value="all" onChange={() => {}} options={[{ value: 'all', label: 'Tất cả' }, { value: 'comic', label: 'Truyện tranh' }]} />,
    { wrapper: Wrapper },
  )
  // Jest has no layout. With a basis of 0 all are equally wide, and a long name breaks into two lines.
  for (const option of screen.getAllByRole('button')) expect(option).toHaveStyle({ flexBasis: 'auto', flexGrow: 1, flexShrink: 1 })
})
