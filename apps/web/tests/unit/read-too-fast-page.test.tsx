import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

vi.mock('@/server/session', () => ({ getViewer: async () => ({ id: 'u1', readerSettings: null }) }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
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
  render(await page())
  expect(screen.getByRole('heading', { name: 'Bạn đọc quá nhanh, thử lại sau ít phút' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Về trang truyện' })).toHaveAttribute('href', '/truyen/kt')
  expect(loads.chapter).not.toHaveBeenCalled()
  expect(loads.audio).not.toHaveBeenCalled()
})
