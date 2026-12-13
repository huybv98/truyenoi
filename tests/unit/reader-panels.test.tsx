import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ComicSettingsPanel } from '@/components/reader/ComicSettingsPanel'
import { DEFAULT_COMIC_SETTINGS, DEFAULT_TEXT_SETTINGS } from '@/components/reader/readerSettings'
import { TextSettingsPanel } from '@/components/reader/TextSettingsPanel'
import { TocPanel } from '@/components/reader/TocPanel'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

const item = (n: number) => ({ n, title: `T${n}`, publishedAt: '2026-01-01', locked: false, priceCoins: null, hasAudio: false, audioDurationSec: null })
let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  push.mockClear()
  fetchMock = vi.fn(async (url: string) => {
    const page = Number(new URL(url, 'http://x').searchParams.get('page'))
    const items = Array.from({ length: 50 }, (_, i) => item((page - 1) * 50 + i + 1))
    return new Response(JSON.stringify({ items, page, pageSize: 50, total: 500, hasMore: page < 10 }), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const pageOf = () => String(fetchMock.mock.calls.at(-1)![0]).match(/page=(\d+)/)![1]

describe('TocPanel', () => {
  it('mở ở trang chứa chương đang đọc và đánh dấu nó', async () => {
    render(<TocPanel slug="s" current={312} total={500} onClose={() => {}} />)
    const cur = await screen.findByRole('link', { name: 'Chương 312: T312' })
    expect(pageOf()).toBe('7')
    expect(cur.getAttribute('aria-current')).toBe('true')
    expect(screen.getByText('7/10')).toBeTruthy()
  })
  it('đổi trang bằng nút trước/sau', async () => {
    render(<TocPanel slug="s" current={1} total={500} onClose={() => {}} />)
    await screen.findByRole('link', { name: 'Chương 1: T1' })
    expect((screen.getByRole('button', { name: 'Trang trước' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }))
    await screen.findByRole('link', { name: 'Chương 51: T51' })
    expect(screen.getByText('2/10')).toBeTruthy()
  })
  it('đi tới chương hợp lệ thì đóng và chuyển trang, số ngoài khoảng bị bỏ qua', async () => {
    const onClose = vi.fn()
    render(<TocPanel slug="s" current={1} total={500} onClose={onClose} />)
    await screen.findByRole('link', { name: 'Chương 1: T1' })
    const input = screen.getByLabelText('Số chương')
    fireEvent.change(input, { target: { value: '501' } }); fireEvent.submit(input.closest('form')!)
    expect(push).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: '120' } }); fireEvent.submit(input.closest('form')!)
    expect(onClose).toHaveBeenCalled()
    expect(push).toHaveBeenCalledWith('/truyen/s/chuong/120')
  })
  it('chương đang đọc đổi thì danh sách theo sang trang mới', async () => {
    const { rerender } = render(<TocPanel slug="s" current={10} total={500} onClose={() => {}} />)
    await screen.findByRole('link', { name: 'Chương 10: T10' })
    rerender(<TocPanel slug="s" current={120} total={500} onClose={() => {}} />)
    await waitFor(() => expect(screen.getByText('3/10')).toBeTruthy())
    const cur = await screen.findByRole('link', { name: 'Chương 120: T120' })
    expect(cur.getAttribute('aria-current')).toBe('true')
  })
  it('báo onJump khi chọn chương trong danh sách hoặc đi tới', async () => {
    const onJump = vi.fn()
    render(<TocPanel slug="s" current={1} total={500} onClose={() => {}} onJump={onJump} />)
    fireEvent.click(await screen.findByRole('link', { name: 'Chương 3: T3' }))
    expect(onJump).toHaveBeenLastCalledWith(3)
    const input = screen.getByLabelText('Số chương')
    fireEvent.change(input, { target: { value: '9' } }); fireEvent.submit(input.closest('form')!)
    expect(onJump).toHaveBeenLastCalledWith(9)
  })
  it('lỗi tải thì báo', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 500 }))
    render(<TocPanel slug="s" current={1} total={500} onClose={() => {}} />)
    expect((await screen.findByRole('alert')).textContent).toBe('Không tải được danh sách chương.')
  })
})

describe('TextSettingsPanel', () => {
  it('A+/A− đổi cỡ chữ trong khoảng 14–28', () => {
    const onChange = vi.fn()
    const { rerender } = render(<TextSettingsPanel settings={DEFAULT_TEXT_SETTINGS} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Tăng cỡ chữ' }))
    expect(onChange).toHaveBeenLastCalledWith({ fontSize: 19 })
    rerender(<TextSettingsPanel settings={{ ...DEFAULT_TEXT_SETTINGS, fontSize: 28 }} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Tăng cỡ chữ' }))
    expect(onChange).toHaveBeenLastCalledWith({ fontSize: 28 })
  })
  it('chọn phông, giãn dòng và màu nền', () => {
    const onChange = vi.fn()
    render(<TextSettingsPanel settings={DEFAULT_TEXT_SETTINGS} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Không chân' }))
    expect(onChange).toHaveBeenLastCalledWith({ font: 'sans' })
    fireEvent.click(within(screen.getByRole('group', { name: 'Giãn dòng' })).getByRole('button', { name: 'Rộng' }))
    expect(onChange).toHaveBeenLastCalledWith({ lineHeight: 2.1 })
    fireEvent.click(screen.getByRole('button', { name: 'Đen' }))
    expect(onChange).toHaveBeenLastCalledWith({ bg: 'black' })
    expect(screen.getByRole('button', { name: 'Vàng giấy' }).getAttribute('aria-pressed')).toBe('true')
  })
})

describe('ComicSettingsPanel', () => {
  it('Cuộn dọc đang chọn, bấm Lật trang được', () => {
    const onChange = vi.fn()
    render(<ComicSettingsPanel settings={DEFAULT_COMIC_SETTINGS} onChange={onChange} />)
    expect(screen.getByRole('button', { name: 'Cuộn dọc' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('group', { name: 'Hướng đọc' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Lật trang' }))
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'page' })
  })
  it('Lật trang: có Hướng đọc, không có Khoảng cách và Khung ảnh', () => {
    const onChange = vi.fn()
    render(<ComicSettingsPanel settings={{ ...DEFAULT_COMIC_SETTINGS, mode: 'page' }} onChange={onChange} />)
    expect(screen.queryByRole('group', { name: 'Khoảng cách' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Khung ảnh' })).toBeNull()
    fireEvent.click(within(screen.getByRole('group', { name: 'Hướng đọc' })).getByRole('button', { name: 'Phải → trái' }))
    expect(onChange).toHaveBeenLastCalledWith({ direction: 'rtl' })
  })
  it('đổi khoảng cách, chất lượng và màu nền', () => {
    const onChange = vi.fn()
    render(<ComicSettingsPanel settings={DEFAULT_COMIC_SETTINGS} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cách nhỏ' }))
    expect(onChange).toHaveBeenLastCalledWith({ gap: true })
    fireEvent.click(screen.getByRole('button', { name: 'Tiết kiệm' }))
    expect(onChange).toHaveBeenLastCalledWith({ quality: 'save' })
  })
})
