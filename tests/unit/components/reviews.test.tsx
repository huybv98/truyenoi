import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AuthorDashboard } from '@/components/author/AuthorDashboard'
import { InfoTab } from '@/components/story-page/InfoTab'
import type { StoryDetail } from '@/lib/api/types'

const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => nav, usePathname: () => '/truyen/x', useSearchParams: () => new URLSearchParams() }))

// ReadMore measures its text; jsdom has no ResizeObserver.
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })

const NOW = '2026-12-10T08:00:00.000Z'
const story = (o: Partial<StoryDetail> = {}): StoryDetail => ({
  id: 's1', slug: 'x', title: 'Truyện thử', type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'Tác Giả' }, genres: [],
  chapterCount: 12, views: 1, rating: 4.25, ratingCount: 2, followers: 1, hasAudio: false, translated: false, editorPick: false, summary: '',
  createdAt: NOW, updatedAt: NOW, description: 'Giới thiệu', bannerUrl: null, commentCount: 0, latestChapters: [], firstAudioN: null,
  viewer: { following: false, readChapter: null, listenChapter: null, listenPositionSec: null, review: null, canReview: false }, ...o,
})
const ratingStat = () => screen.getByText('Đánh giá', { selector: 'span' }).parentElement!

describe('số sao từ review', () => {
  it('ô Đánh giá: một chữ số thập phân, chưa ai chấm thì "Chưa có"', () => {
    const { unmount } = render(<InfoTab story={story()} />)
    expect(within(ratingStat()).getByText('4.3')).toBeInTheDocument()
    unmount()
    render(<InfoTab story={story({ rating: 0, ratingCount: 0 })} />)
    expect(within(ratingStat()).getByText('Chưa có')).toBeInTheDocument()
  })

  it('dòng truyện khu tác giả: ★ khi có, "Chưa có đánh giá" khi chưa', () => {
    const q = { usedBytes: 0, limitBytes: 1 }
    const s = story()
    render(<AuthorDashboard data={{ storyCount: 2, publishedChapters: 1, totalViews: 1, image: q, audio: q, stories: [
      { ...s, id: 'a1', title: 'Có sao', draftCount: 0 }, { ...s, id: 'a2', title: 'Chưa sao', rating: 0, ratingCount: 0, draftCount: 0 },
    ] }} />)
    const [first, second] = screen.getAllByTestId('author-story')
    expect(first).toHaveTextContent('★ 4.3')
    expect(second).toHaveTextContent('Chưa có đánh giá')
  })
})
