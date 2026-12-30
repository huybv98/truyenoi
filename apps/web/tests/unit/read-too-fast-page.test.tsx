import { act, render, screen } from '@testing-library/react'
import type * as Navigation from 'next/navigation'
import { expect, it, vi } from 'vitest'
import { ListenSessionProvider, useListenSession, type Session } from '@/components/listen/ListenSession'

vi.mock('@/server/session', () => ({ getViewer: async () => ({ id: 'u1', readerSettings: null }) }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('next/navigation', async (original) => ({ ...(await original<typeof Navigation>()), useRouter: () => ({ replace: vi.fn() }), usePathname: () => '/truyen/kt/nghe/5' }))
const loads = vi.hoisted(() => ({ chapter: vi.fn(), audio: vi.fn() }))
vi.mock('@/server/services/read-limit', () => ({ readTooFast: async () => true }))
vi.mock('@/server/services/chapters', () => ({ getChapter: loads.chapter, getChapterAudio: loads.audio, getAudioNeighbours: vi.fn() }))
const { default: ChapterPage } = await import('@/app/(reader)/truyen/[slug]/chuong/[n]/page')
const { default: ListenPage } = await import('@/app/(reader)/truyen/[slug]/nghe/[n]/page')

const params = Promise.resolve({ slug: 'kt', n: '5' })

it.each([
  ['trang đọc', () => ChapterPage({ params, searchParams: Promise.resolve({}) })],
  ['trang nghe', () => ListenPage({ params })],
])('%s vượt giới hạn hiện màn đọc quá nhanh, không tải nội dung', async (_name, page) => {
  render(await page(), { wrapper: ListenSessionProvider }) // as in the root layout
  expect(screen.getByRole('heading', { name: 'Bạn đọc quá nhanh, thử lại sau ít phút' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Về trang truyện' })).toHaveAttribute('href', '/truyen/kt')
  expect(loads.chapter).not.toHaveBeenCalled()
  expect(loads.audio).not.toHaveBeenCalled()
})

it('trang nghe vượt giới hạn khi audio đang phát: vẫn có nút dừng và đóng', async () => {
  HTMLMediaElement.prototype.load = vi.fn(); HTMLMediaElement.prototype.pause = vi.fn()
  const ref: { s: Session | null } = { s: null }
  function Probe() { ref.s = useListenSession(); return null }
  render(<><Probe />{await ListenPage({ params })}</>, { wrapper: ListenSessionProvider })
  expect(screen.queryByRole('button', { name: 'Đóng trình phát' })).toBeNull()
  const audio = { n: 2, url: '/2.mp3', durationSec: 60, sizeBytes: 1, narrator: 'N' }
  act(() => ref.s!.start({ slug: 'kt', storyTitle: 'T', coverUrl: '/c.jpg', total: 9, n: 2, chapterTitle: 'C', audio, prevN: null, nextN: 3, isLoggedIn: false }, { startSec: 0 }))
  expect(screen.getByRole('button', { name: 'Phát' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Đóng trình phát' })).toBeInTheDocument()
})
