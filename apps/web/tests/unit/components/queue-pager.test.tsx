import { render, screen } from '@testing-library/react'
import { QueuePager } from '@/components/admin/QueuePager'

it('giữ tham số của bảng khác, trang 1 thì bỏ tham số', () => {
  render(<QueuePager label="Phân trang báo cáo" param="baocao" page={2} total={45} pageSize={20} params={{ trang: '3', baocao: '2', q: 'an' }} />)
  expect(screen.getByRole('link', { name: 'Trước' })).toHaveAttribute('href', '/quan-tri?trang=3&q=an')
  expect(screen.getByRole('link', { name: 'Sau' })).toHaveAttribute('href', '/quan-tri?trang=3&baocao=3&q=an')
  expect(screen.getByText('Trang 2 / 3')).toBeInTheDocument()
})
it('một trang thì không hiện gì', () => {
  const { container } = render(<QueuePager label="x" param="duyet" page={1} total={20} pageSize={20} params={{}} />)
  expect(container).toBeEmptyDOMElement()
})
