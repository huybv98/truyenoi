import { render, screen } from '@testing-library/react'
import type { StorySummary } from '@truyenoi/api/types'

const story = (id: string, hasAudio: boolean): StorySummary => ({
  id, slug: id, title: `Truyện ${id}`, type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'A' }, genres: [],
  chapterCount: 10, views: 1, rating: 1, ratingCount: 1, followers: 1, hasAudio, translated: false, editorPick: false, adult: false, summary: 'tóm tắt',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
})
vi.mock('@/server/session', () => ({ getViewer: async () => ({ id: 'u1', name: 'U', email: 'u@x', avatarUrl: null, role: 'reader', showAdult: false, readerSettings: null }) }))
vi.mock('@/server/services/stories', () => ({ listGenres: async () => [] }))
vi.mock('@/server/services/home', () => ({
  getHomeFeed: async () => ({ hero: [], editorPicks: [], updated: [], recentComments: [], newNovels: [], newComics: [], newAudio: [], continueReading: [{ story: story('a', true), readChapter: 3 }] }),
}))
import Page from '@/app/(site)/page'

it('thẻ Đang đọc không có icon audio dù truyện có audio', async () => {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
  render(await Page())
  expect(screen.getByText('Đang đọc Ch.3')).toBeInTheDocument()
  expect(screen.queryByRole('img', { name: 'Có audio' })).toBeNull()
})
