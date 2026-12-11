import { render, screen } from '@testing-library/react'
import { LibraryList } from '@/components/library/LibraryList'

it('tủ truyện trống', () => {
  render(<LibraryList items={[]} tab="following" />)
  expect(screen.getByText('Chưa theo dõi truyện nào.')).toBeInTheDocument()
})
it('tủ truyện đang đọc trống', () => {
  render(<LibraryList items={[]} tab="reading" />)
  expect(screen.getByText('Chưa đọc truyện nào.')).toBeInTheDocument()
})
