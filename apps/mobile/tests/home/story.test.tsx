import '../server'
import { render, screen } from '@testing-library/react-native'
import type { SortKey, StorySummary } from '@truyenoi/api/types'
import type { ReactElement } from 'react'
import { API_URL, imageUrl } from '@/api/url'
import { GenreTags } from '@/story/GenreTags'
import { StoryGridItem } from '@/story/StoryGridItem'
import { StoryListItem } from '@/story/StoryListItem'
import { Wrapper } from '../ui/wrapper'
import home from '../../../../contracts/home.json'

const story: StorySummary = {
  ...(home.editorPicks[0] as StorySummary), title: 'Kiếm Tâm', views: 1_250_000, rating: 4.25, ratingCount: 8, chapterCount: 500, status: 'completed',
  author: { id: 'a', name: 'Lục Trà' }, summary: 'Một thiếu niên.', createdAt: '2026-12-01T18:00:00Z', updatedAt: '2026-12-23T00:00:00Z',
}
const now = new Date('2026-12-24T00:00:00Z')
const show = (ui: ReactElement) => render(ui, { wrapper: Wrapper })

it('dòng truyện: loại, số chương, tình trạng, tóm tắt; dòng cuối nói theo cách đang xếp', async () => {
  const line = (metaKind: SortKey, change: Partial<StorySummary> = {}, period?: 'week') => <StoryListItem story={{ ...story, ...change }} metaKind={metaKind} period={period} now={now} />
  await show(line('views'))
  expect(screen.getByRole('link')).toHaveTextContent('Kiếm TâmTiểu thuyết · 500 chương · Hoàn thànhTiên hiệpHành độngMột thiếu niên.Lục Trà · 1.3M lượt đọc')
  await screen.rerender(line('views', { periodViews: 4200 }, 'week'))
  expect(screen.getByText('Lục Trà · 4k lượt đọc 7 ngày qua')).toBeOnTheScreen()
  await screen.rerender(line('rating'))
  expect(screen.getByText('Lục Trà · ★ 4.3')).toBeOnTheScreen()
  await screen.rerender(line('rating', { ratingCount: 0 }))
  expect(screen.getByText('Lục Trà · Chưa có đánh giá')).toBeOnTheScreen()
  // 1 AM on the 2nd in Vietnam, wherever the phone is.
  await screen.rerender(line('newest'))
  expect(screen.getByText('Lục Trà · 2/12/2026')).toBeOnTheScreen()
  await screen.rerender(line('updated'))
  expect(screen.getByText('Lục Trà · 1 ngày trước')).toBeOnTheScreen()
})

it('ô truyện: số chương và thể loại đầu; nhãn 18+ chỉ ở truyện người lớn', async () => {
  await show(<StoryGridItem story={story} />)
  expect(screen.getByText('500 chương · Tiên hiệp')).toBeOnTheScreen()
  expect(screen.queryByText('18+')).toBeNull()
  await screen.rerender(<StoryGridItem story={{ ...story, adult: true, genres: [] }} />)
  expect(screen.getByText('500 chương')).toBeOnTheScreen()
  expect(screen.getByText('18+')).toBeOnTheScreen()
})

it('thể loại: hiện hai, còn lại đếm số', async () => {
  const genres = ['Một', 'Hai', 'Ba', 'Bốn'].map((name, i) => ({ slug: `g${i}`, name }))
  await show(<GenreTags genres={genres} />)
  expect(screen.getAllByText(/./).map((text) => text.children.join(''))).toEqual(['Một', 'Hai', '+2'])
  await screen.rerender(<GenreTags genres={genres.slice(0, 2)} />)
  expect(screen.queryByText(/\+/)).toBeNull()
})

it('ảnh bìa mặc định của web là đường dẫn trên máy chủ; ảnh khác giữ nguyên địa chỉ', () => {
  expect(imageUrl('/cover-placeholder.svg')).toBe(`${API_URL}/cover-placeholder.svg`)
  expect(imageUrl('https://media.example/a.webp')).toBe('https://media.example/a.webp')
})
