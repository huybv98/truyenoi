import { fireEvent, render, screen } from '@testing-library/react'
import type { LibraryItem } from '@truyenoi/api/types'
import { LibraryList } from '@/components/library/LibraryList'
import { LibraryBrowser } from '@/components/library/LibraryBrowser'

it('tủ truyện trống có lối sang Khám phá', () => {
  render(<LibraryList items={[]} tab="following" />)
  expect(screen.getByText('Chưa theo dõi truyện nào.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Khám phá truyện' })).toHaveAttribute('href', '/kham-pha')
})
it('tủ truyện đang đọc trống', () => {
  render(<LibraryList items={[]} tab="reading" />)
  expect(screen.getByText('Chưa đọc truyện nào.')).toBeInTheDocument()
})

const item = (o: Partial<LibraryItem> = {}): LibraryItem => ({
  story: { id: 's1', slug: 'kiem-tam', title: 'Kiếm Tâm', type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'A' }, genres: [], chapterCount: 200, views: 1, rating: 1, ratingCount: 1, followers: 1, hasAudio: false, translated: false, editorPick: false, adult: false, summary: '', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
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

describe('tủ truyện web: lọc rồi danh sách', () => {
  const A = item({ story: { ...item().story, id: 'a', slug: 'a', title: 'Kiếm Tâm Vấn Đạo' }, readChapter: 20, newChapters: 180 })
  const B = item({ story: { ...item().story, id: 'b', slug: 'b', title: 'Hải Tặc', type: 'comic' }, readChapter: null, newChapters: 0 })
  const rows = () => screen.queryAllByTestId('library-row')
  const pick = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }))
  beforeEach(() => { render(<LibraryBrowser reading={[A]} following={[A, B]} />) })

  it('không có tab; nút lọc có số, mặc định Tất cả, truyện vừa đọc vừa theo dõi chỉ hiện một lần', () => {
    expect(screen.queryByRole('tab')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Tủ truyện' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tất cả (2)' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Đang đọc (1)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Theo dõi (2)' })).toBeInTheDocument()
    expect(rows().map((r) => r.getAttribute('href'))).toEqual(['/truyen/a', '/truyen/b'])
    expect(rows()[0]).toHaveTextContent('Đang đọc: 20/200 chương')
    expect(rows()[1]).toHaveTextContent('Mới nhất: chương 200')
    expect(screen.getByText('2 truyện')).toBeInTheDocument()
  })

  it('lọc theo kệ và theo loại', () => {
    pick(/^Đang đọc/)
    expect(rows()).toHaveLength(1)
    pick(/^Theo dõi/)
    expect(rows()).toHaveLength(2)
    expect(rows()[0]).toHaveTextContent('180 chương mới')
    pick('Truyện tranh')
    expect(rows().map((r) => r.getAttribute('href'))).toEqual(['/truyen/b'])
  })

  it('tìm theo tên không dấu; không khớp thì có nút bỏ lọc', () => {
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm trong tủ truyện' }), { target: { value: 'kiem tam' } })
    expect(rows().map((r) => r.getAttribute('href'))).toEqual(['/truyen/a'])
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm trong tủ truyện' }), { target: { value: 'zzz' } })
    expect(rows()).toHaveLength(0)
    expect(screen.getByText('Không có truyện nào khớp bộ lọc.')).toBeInTheDocument()
    pick('Bỏ lọc')
    expect(rows()).toHaveLength(2)
  })
})
