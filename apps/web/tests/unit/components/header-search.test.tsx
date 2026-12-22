import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HeaderSearch } from '@/components/shell/HeaderSearch'

const nav = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => nav }))

const story = (slug: string, title: string) => ({
  id: slug, slug, title, type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'Lăng Vân' }, genres: [],
  chapterCount: 1, views: 0, rating: 0, ratingCount: 0, followers: 0, hasAudio: false, translated: false, editorPick: false, adult: false,
  summary: '', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
})
const urls: string[] = []

beforeEach(() => {
  nav.push.mockReset(); urls.length = 0
  vi.stubGlobal('fetch', vi.fn(async (u: string) => {
    urls.push(u)
    const body = u.startsWith('/api/v1/stories')
      ? { items: [story('kiem-tam', 'Kiếm Tâm Vấn Đạo'), story('kiem-hiep', 'Kiếm Hiệp')], page: 1, pageSize: 5, total: 2, hasMore: false }
      : [{ id: 'a1', name: 'Kiếm Sĩ' }, { id: 'a2', name: 'B' }, { id: 'a3', name: 'C' }, { id: 'a4', name: 'D' }]
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })
  }))
})
afterEach(() => vi.unstubAllGlobals())

async function openAndType(text: string) {
  render(<HeaderSearch />)
  fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
  const box = screen.getByRole('combobox', { name: 'Tìm truyện, tác giả' })
  expect(box).toHaveFocus()
  fireEvent.change(box, { target: { value: text } })
  return box
}

it('gợi ý sau khi ngừng gõ: tối đa 5 truyện và 3 tác giả, cùng mục xem tất cả', async () => {
  const box = await openAndType('kiem')
  expect(urls).toHaveLength(0) // debounced
  await screen.findByRole('option', { name: /Kiếm Tâm Vấn Đạo/ })
  expect(urls).toContain('/api/v1/stories?q=kiem&pageSize=5')
  expect(urls).toContain('/api/v1/authors?q=kiem')
  expect(screen.getAllByRole('option')).toHaveLength(2 + 3 + 1)
  expect(screen.getByRole('option', { name: 'Xem tất cả kết quả' })).toBeInTheDocument()
  expect(box).toHaveAttribute('aria-expanded', 'true')
  expect(box).toHaveAttribute('aria-controls', screen.getByRole('listbox').id)
})

it('mũi tên chọn mục qua aria-activedescendant, Enter mở mục đó', async () => {
  const box = await openAndType('kiem')
  await screen.findByRole('option', { name: /Kiếm Tâm Vấn Đạo/ })
  fireEvent.keyDown(box, { key: 'ArrowDown' })
  fireEvent.keyDown(box, { key: 'ArrowDown' })
  const second = screen.getByRole('option', { name: /Kiếm Hiệp/ })
  expect(box).toHaveAttribute('aria-activedescendant', second.id)
  expect(second).toHaveAttribute('aria-selected', 'true')
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(nav.push).toHaveBeenCalledWith('/truyen/kiem-hiep')
})

it('tác giả mở khám phá lọc theo tác giả', async () => {
  await openAndType('kiem')
  fireEvent.click(await screen.findByRole('option', { name: /Kiếm Sĩ/ }))
  expect(nav.push).toHaveBeenCalledWith('/kham-pha?author=Ki%E1%BA%BFm%20S%C4%A9')
})

it('Enter khi chưa chọn mục mở khám phá với từ khóa', async () => {
  const box = await openAndType('  kiem tam ')
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(nav.push).toHaveBeenCalledWith('/kham-pha?q=kiem%20tam')
})

it('Escape đóng ô tìm và trả focus về nút', async () => {
  const box = await openAndType('ki')
  fireEvent.keyDown(box, { key: 'Escape' })
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tìm kiếm' })).toHaveFocus()
})

it('dưới 2 ký tự thì không gọi API', async () => {
  await openAndType('k')
  await act(async () => { await new Promise((r) => setTimeout(r, 400)) })
  expect(urls).toHaveLength(0)
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
})
