import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AudioPlayer } from '@/components/listen/AudioPlayer'

const replace = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }))
vi.mock('@/components/story/Cover', () => ({ Cover: () => null }))

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
const play = vi.fn(async () => {})
const pause = vi.fn()
const load = vi.fn()
beforeEach(() => {
  vi.useFakeTimers(); replace.mockClear(); play.mockClear(); pause.mockClear(); load.mockClear()
  HTMLMediaElement.prototype.play = play; HTMLMediaElement.prototype.pause = pause; HTMLMediaElement.prototype.load = load
})
afterEach(() => vi.useRealTimers())

const base = { slug: 's', storyTitle: 'T', coverUrl: '/c.jpg', total: 10, chapterTitle: 'C', prevN: null, nextN: 4 as number | null, isLoggedIn: false, startSec: 0 }
const au = (n: number, url = `/a${n}.wav`) => ({ n, url, durationSec: 60, sizeBytes: 1, narrator: 'N' })
const mount = (o: Partial<typeof base> = {}) => render(<AudioPlayer {...base} {...o} n={2} audio={au(2)} />)
const byText = (c: HTMLElement, re: RegExp) => [...c.querySelectorAll('button')].find((b) => re.test(b.textContent ?? ''))!

it('hẹn giờ 15 phút hết thì tạm dừng', () => {
  const { container } = mount()
  fireEvent.click(byText(container, /Hẹn giờ/))
  act(() => { vi.advanceTimersByTime(15 * 60_000) })
  expect(pause).toHaveBeenCalled()
})
it('hết chương với hẹn giờ "Hết chương" thì dừng, không sang chương', () => {
  const { container } = mount()
  const b = byText(container, /Hẹn giờ/); for (let i = 0; i < 4; i++) fireEvent.click(b)
  expect(b.textContent).toContain('Hết chương')
  fireEvent.ended(container.querySelector('audio')!)
  expect(replace).not.toHaveBeenCalled()
})
it('hết chương, hẹn giờ tắt thì sang chương sau', () => {
  const { container } = mount()
  fireEvent.ended(container.querySelector('audio')!)
  expect(replace).toHaveBeenCalledWith('/truyen/s/nghe/4')
})
it('hết chương cuối có audio thì dừng', () => {
  const { container } = mount({ nextN: null })
  fireEvent.ended(container.querySelector('audio')!)
  expect(replace).not.toHaveBeenCalled()
})
it('sang chương giữ nguyên thẻ audio, đổi src và tự phát', () => {
  const { container, rerender } = mount()
  const a = container.querySelector('audio')!
  fireEvent.ended(a)
  rerender(<AudioPlayer {...base} n={4} audio={au(4)} />)
  expect(container.querySelector('audio')).toBe(a)
  expect(a.getAttribute('src')).toBe('/a4.wav')
  expect(load).toHaveBeenCalled(); expect(play).toHaveBeenCalledTimes(1)
})
it('play bị từ chối thì nút vẫn là Phát', async () => {
  play.mockRejectedValueOnce(new Error('NotAllowed'))
  const { container, rerender } = mount()
  fireEvent.ended(container.querySelector('audio')!)
  rerender(<AudioPlayer {...base} n={4} audio={au(4)} />)
  await act(async () => {})
  expect(container.querySelector('button[aria-label="Phát"]')).not.toBeNull()
})
