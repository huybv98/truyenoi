import { render, screen } from '@testing-library/react'
import type { LibraryItem } from '@/lib/api/types'
import { LibraryList } from '@/components/library/LibraryList'

it('tủ truyện trống', () => {
  render(<LibraryList items={[]} tab="following" />)
  expect(screen.getByText('Chưa theo dõi truyện nào.')).toBeInTheDocument()
})
it('tủ truyện đang đọc trống', () => {
  render(<LibraryList items={[]} tab="reading" />)
  expect(screen.getByText('Chưa đọc truyện nào.')).toBeInTheDocument()
})

const item = (o: Partial<LibraryItem> = {}): LibraryItem => ({
  story: { id: 's1', slug: 'kiem-tam', title: 'Kiếm Tâm', type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'A' }, genres: [], chapterCount: 200, views: 1, rating: 1, followers: 1, hasAudio: false, translated: false, editorPick: false, summary: '', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
  readChapter: 50, lastReadAt: null, newChapters: 0, ...o,
})
it('dòng đang đọc là một liên kết có tiến độ', () => {
  render(<LibraryList items={[item()]} tab="reading" />)
  const row = screen.getByTestId('library-row')
  expect(row).toHaveAttribute('href', '/truyen/kiem-tam')
  expect(row).toHaveTextContent('Kiếm Tâm')
  expect(row).toHaveTextContent('Đang đọc: 50/200 chương')
  expect(row.querySelector('[style*="width: 25%"]')).not.toBeNull()
})
it('dòng theo dõi hiện số chương mới hoặc chương mới nhất', () => {
  const { rerender } = render(<LibraryList items={[item({ newChapters: 3 })]} tab="following" />)
  expect(screen.getByText('3 chương mới')).toBeInTheDocument()
  rerender(<LibraryList items={[item()]} tab="following" />)
  expect(screen.getByText('Mới nhất: chương 200')).toBeInTheDocument()
})
