import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudioField } from '@/components/author/AudioField'
import { AuthorDashboard } from '@/components/author/AuthorDashboard'
import { ChapterForm } from '@/components/author/ChapterForm'
import { PageUploader, type PageItem } from '@/components/author/PageUploader'
import { StoryForm } from '@/components/author/StoryForm'
import { ApiClientError } from '@truyenoi/api/client'
import type { AuthorStory } from '@truyenoi/api/types'
import { fromVnInput, toVnInput } from '@/lib/schedule'

const h = vi.hoisted(() => ({ apiFetch: vi.fn(), readChapterFile: vi.fn(), uploadFile: vi.fn(), compressImage: vi.fn(), compressAudio: vi.fn(), readDuration: vi.fn() }))
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@truyenoi/api/client', async (orig) => ({ ...(await orig<typeof import('@truyenoi/api/client')>()), apiFetch: (...a: unknown[]) => h.apiFetch(...a) }))
vi.mock('@/components/author/chapterFile', async (orig) => ({ ...(await orig<typeof import('@/components/author/chapterFile')>()), readChapterFile: (...a: unknown[]) => h.readChapterFile(...a) }))
vi.mock('@/components/author/uploadFile', async (orig) => ({ ...(await orig<typeof import('@/components/author/uploadFile')>()), uploadFile: (...a: unknown[]) => h.uploadFile(...a) }))
vi.mock('@/components/author/compress', async (orig) => ({ ...(await orig<typeof import('@/components/author/compress')>()), compressImage: (...a: unknown[]) => h.compressImage(...a), compressAudio: (...a: unknown[]) => h.compressAudio(...a), readDuration: (...a: unknown[]) => h.readDuration(...a) }))

let n = 0
const revoke = vi.fn()
beforeEach(() => {
  n = 0
  revoke.mockReset()
  router.push.mockReset(); router.refresh.mockReset(); router.replace.mockReset()
  h.apiFetch.mockReset()
  h.readChapterFile.mockReset()
  h.uploadFile.mockReset()
  h.compressImage.mockReset().mockImplementation(async (f: Blob) => f)
  h.compressAudio.mockReset()
  h.readDuration.mockReset()
  URL.createObjectURL = vi.fn(() => `blob:t${n++}`)
  URL.revokeObjectURL = revoke
  // Radix sizes the hidden form input of StoryForm's checkbox; jsdom has no ResizeObserver.
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

const file = (name: string, type: string) => new File(['x'], name, { type })
const pick = (el: HTMLElement, f: File) => fireEvent.change(el, { target: { files: [f] } })

describe('ChapterForm lỗi từ máy chủ', () => {
  const base = { storyId: 's', storyTitle: 'T', type: 'text' as const, initial: { n: 1, title: 'Chương', paragraphs: ['a'] }, imageRemaining: 1e9, audioRemaining: 1e9 }
  it('lỗi paragraphs hiện ở ô nội dung', async () => {
    h.apiFetch.mockRejectedValue(new ApiClientError(422, 'VALIDATION_ERROR', 'x', { paragraphs: 'Máy chủ từ chối nội dung' }))
    render(<ChapterForm {...base} />)
    fireEvent.click(screen.getByRole('button', { name: 'Đăng chương' }))
    expect(await screen.findByText('Máy chủ từ chối nội dung')).toBeInTheDocument()
  })
  it('lỗi ở trường form không có ô riêng (audio key) vẫn hiện, không bị nuốt', async () => {
    h.apiFetch.mockRejectedValue(new ApiClientError(400, 'VALIDATION_ERROR', 'x', { key: 'Tệp chưa được tải lên' }))
    render(<ChapterForm {...base} />)
    fireEvent.click(screen.getByRole('button', { name: 'Đăng chương' }))
    expect(await screen.findByText('Tệp chưa được tải lên')).toBeInTheDocument()
  })
  it('lỗi pageKeys hiện ở khu ảnh trang', async () => {
    h.apiFetch.mockRejectedValue(new ApiClientError(422, 'VALIDATION_ERROR', 'x', { pageKeys: 'Trang không hợp lệ' }))
    render(<ChapterForm {...base} type="comic" initial={{ n: 1, title: 'Chương', pageKeys: ['k'] }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Đăng chương' }))
    expect(await screen.findByText('Trang không hợp lệ')).toBeInTheDocument()
  })
})

describe('xem trước ảnh đã lưu', () => {
  it('StoryForm hiện bìa ban đầu bằng coverUrl', () => {
    const { container } = render(<StoryForm genres={[]} imageRemaining={1e9} storyId="s" initial={{ title: 'T', type: 'text', translated: false, genres: [], status: 'ongoing', description: '', coverKey: 'cover/a.webp' }} coverUrl="https://media.example/cover/a.webp" />)
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://media.example/cover/a.webp')
  })
  it('ChapterForm hiện trang bằng pageUrls và vẫn gửi khóa', async () => {
    h.apiFetch.mockResolvedValue({ id: 'c1' })
    render(<ChapterForm storyId="s" storyTitle="T" type="comic" initial={{ n: 1, title: 'Chương', pageKeys: ['page/a.webp'] }} pageUrls={['https://media.example/page/a.webp']} imageRemaining={1e9} audioRemaining={1e9} />)
    expect(within(screen.getByTestId('chapter-edit')).getByAltText('Trang 1')).toHaveAttribute('src', 'https://media.example/page/a.webp')
    fireEvent.click(screen.getByRole('button', { name: 'Đăng chương' }))
    await waitFor(() => expect(h.apiFetch).toHaveBeenCalled())
    expect(JSON.parse(h.apiFetch.mock.calls[0][2].body).pageKeys).toEqual(['page/a.webp'])
  })
})

describe('ChapterForm nút đăng (#438)', () => {
  const base = { storyId: 's', storyTitle: 'T', type: 'text' as const, initial: { n: 1, title: 'Chương', paragraphs: ['a'] }, imageRemaining: 1e9, audioRemaining: 1e9 }
  it('bận trong lúc gửi, gửi xong thì báo Đã đăng', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => { release = r })
    h.apiFetch.mockImplementation(async () => { await gate; return { id: 'c1' } })
    render(<ChapterForm {...base} />)
    const btn = screen.getByRole('button', { name: 'Đăng chương' })
    expect(btn).toHaveAttribute('type', 'button')
    fireEvent.click(btn)
    expect(btn).toHaveAttribute('aria-busy', 'true')
    await act(async () => { release() })
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Đã đăng'))
    expect(btn).not.toHaveAttribute('aria-busy')
  })
  it('lỗi thì hết bận và lỗi hiện như cũ', async () => {
    h.apiFetch.mockRejectedValue(new ApiClientError(422, 'VALIDATION_ERROR', 'x', { paragraphs: 'Máy chủ từ chối nội dung' }))
    render(<ChapterForm {...base} />)
    fireEvent.click(screen.getByRole('button', { name: 'Đăng chương' }))
    expect(await screen.findByText('Máy chủ từ chối nội dung')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đăng chương' })).not.toHaveAttribute('aria-busy')
    expect(screen.getByRole('status')).not.toHaveTextContent('Đã đăng')
  })
})

describe('ChapterForm lưu nháp', () => {
  const base = { storyId: 's', storyTitle: 'T', type: 'text' as const, initial: { n: 1, title: 'Chương', paragraphs: ['a'] }, imageRemaining: 1e9, audioRemaining: 1e9 }
  it('soạn và xem trước cùng có trong trang; gõ tên thì bản xem trước đổi theo', () => {
    render(<ChapterForm {...base} />)
    fireEvent.change(screen.getByLabelText('Tên chương'), { target: { value: 'Gió nổi' } })
    expect(within(screen.getByTestId('chapter-preview')).getByText('Chương 1: Gió nổi')).toBeInTheDocument()
  })
  it('chương mới: tạo nháp, không gọi publish, chuyển sang trang sửa', async () => {
    h.apiFetch.mockResolvedValue({ id: 's:7' })
    render(<ChapterForm {...base} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/tac-gia/chuong/s:7/sua'))
    expect(h.apiFetch.mock.calls.map((c) => c[0])).toEqual(['/api/v1/author/stories/s/chapters'])
    // The toast needs ToastProvider (absent here); the publish button must not claim "Đã đăng".
    expect(screen.getByRole('status')).not.toHaveTextContent('Đã đăng')
  })
  it('nháp có sẵn: PATCH rồi làm mới, không publish', async () => {
    h.apiFetch.mockResolvedValue({ id: 'c1' })
    render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'draft', audio: null }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(router.refresh).toHaveBeenCalled())
    expect(h.apiFetch.mock.calls.map((c) => [c[0], c[2].method])).toEqual([['/api/v1/author/chapters/c1', 'PATCH']])
  })
  it('đang lưu nháp: nút Lưu nháp báo bận, nút Đăng không quay, không báo "Đang đăng", bấm Đăng không gửi thêm', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => { release = r })
    h.apiFetch.mockImplementation(async () => { await gate; return { id: 's:7' } })
    render(<ChapterForm {...base} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    const draft = screen.getByRole('button', { name: 'Đang lưu…' })
    expect(draft).toHaveAttribute('aria-busy', 'true')
    const publish = screen.getByRole('button', { name: 'Đăng chương' })
    expect(publish).not.toHaveAttribute('aria-busy')
    expect(screen.getByRole('status')).not.toHaveTextContent('Đang đăng')
    fireEvent.click(publish)
    expect(h.apiFetch).toHaveBeenCalledTimes(1)
    await act(async () => { release() })
    await waitFor(() => expect(router.replace).toHaveBeenCalled())
    expect(h.apiFetch).toHaveBeenCalledTimes(1)
  })
  it('đang lưu: khóa số, tên, nội dung, nút định dạng và nhập tệp; lưu xong mở lại', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => { release = r })
    h.apiFetch.mockImplementation(async () => { await gate; throw new ApiClientError(500, 'X', 'x') })
    render(<ChapterForm {...base} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    for (const l of ['Số chương', 'Tên chương', 'Nội dung']) expect(screen.getByLabelText(l)).toHaveAttribute('readonly')
    for (const l of ['In đậm', 'In nghiêng', 'Trích dẫn']) expect(screen.getByRole('button', { name: l })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Nhập từ tệp/ })).toBeDisabled()
    await act(async () => { release() })
    await waitFor(() => expect(screen.getByLabelText('Nội dung')).not.toHaveAttribute('readonly'))
  })
  it('đang lưu: khóa đổi và xóa audio; lưu xong mở lại', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => { release = r })
    h.apiFetch.mockImplementation(async () => { await gate; throw new ApiClientError(500, 'X', 'x') })
    render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'draft', audio: { n: 1, url: 'audio/a.mp3', durationSec: 60, sizeBytes: 1000, narrator: '' } }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    expect(screen.getByRole('button', { name: 'Đổi tệp' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Xóa' })).toBeDisabled()
    await act(async () => { release() })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xóa' })).toBeEnabled())
  })
  it('đang lưu chương tranh: khóa thêm, xóa, chuyển trang; lưu xong mở lại', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => { release = r })
    h.apiFetch.mockImplementation(async () => { await gate; throw new ApiClientError(500, 'X', 'x') })
    render(<ChapterForm {...base} type="comic" initial={{ n: 1, title: 'Chương', pageKeys: ['a', 'b'] }} chapter={{ id: 'c1', status: 'draft', audio: null }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    for (const l of ['chọn tệp', 'Xóa trang 1', 'Chuyển trang 1 sang phải']) expect(screen.getByRole('button', { name: l })).toBeDisabled()
    expect(screen.getAllByTestId('page-item')[0]).toHaveAttribute('draggable', 'false')
    await act(async () => { release() })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xóa trang 1' })).toBeEnabled())
  })
  it('đang tải audio: không lưu được, báo đợi tải xong; tải xong thì lưu được', async () => {
    let done!: (k: string) => void
    h.readDuration.mockResolvedValue(60)
    h.compressAudio.mockResolvedValue(new Blob([new Uint8Array(5)]))
    h.uploadFile.mockReturnValueOnce(new Promise((r) => { done = r }))
    h.apiFetch.mockResolvedValue({ id: 'c1' })
    render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'draft', audio: null }} />)
    pick(screen.getByLabelText('Chọn tệp audio'), file('a.mp3', 'audio/mpeg'))
    await waitFor(() => expect(h.uploadFile).toHaveBeenCalled())
    expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Đăng chương' }))
    expect(await screen.findByText('Đợi tải tệp xong rồi lưu')).toBeInTheDocument()
    expect(h.apiFetch).not.toHaveBeenCalled()
    await act(async () => { done('audio/k.mp3') })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeEnabled())
  })
  it('lưu nháp kèm audio mới: lần lưu sau không gửi lại audio', async () => {
    h.readDuration.mockResolvedValue(60)
    h.compressAudio.mockResolvedValue(new Blob([new Uint8Array(5)]))
    h.uploadFile.mockResolvedValue('audio/k.mp3')
    h.apiFetch.mockResolvedValue({ id: 'c1' })
    render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'draft', audio: null }} />)
    pick(screen.getByLabelText('Chọn tệp audio'), file('a.mp3', 'audio/mpeg'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeEnabled())
    await screen.findByText('a.mp3')
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(2))
    expect(h.apiFetch.mock.calls.map((c) => c[2].method)).toEqual(['PATCH', 'PUT', 'PATCH'])
  })
  it('đang tải trang truyện tranh: không lưu được', async () => {
    h.uploadFile.mockReturnValueOnce(new Promise(() => {}))
    render(<ChapterForm {...base} type="comic" initial={{ n: 1, title: 'Chương', pageKeys: ['a'] }} chapter={{ id: 'c1', status: 'draft', audio: null }} />)
    pick(screen.getByLabelText('Chọn ảnh trang'), file('b.webp', 'image/webp'))
    await waitFor(() => expect(h.uploadFile).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: 'Đăng chương' }))
    expect(await screen.findByText('Đợi tải tệp xong rồi lưu')).toBeInTheDocument()
    expect(h.apiFetch).not.toHaveBeenCalled()
  })
  it('chương đã đăng: không có nút Lưu nháp', () => {
    render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'published', audio: null }} />)
    expect(screen.queryByRole('button', { name: 'Lưu nháp' })).toBeNull()
  })
  it('thiếu tên chương: không gọi API, lỗi hiện ở ô', () => {
    render(<ChapterForm {...base} initial={{ n: 1, title: '', paragraphs: ['a'] }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    expect(screen.getByText('Nhập tên chương')).toBeInTheDocument()
    expect(h.apiFetch).not.toHaveBeenCalled()
  })
})

describe('ChapterForm nhập tệp', () => {
  const base = { storyId: 's', storyTitle: 'T', type: 'text' as const, imageRemaining: 1e9, audioRemaining: 1e9 }
  const docx = file('c.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  it('chương mới: điền số, tên trống thì điền tên, thay nội dung', async () => {
    h.readChapterFile.mockResolvedValue({ n: 12, title: 'Gió nổi', text: 'A\n\nB' })
    const confirm = vi.spyOn(window, 'confirm')
    render(<ChapterForm {...base} initial={{ n: 5, title: '', paragraphs: [] }} />)
    pick(screen.getByLabelText('Chọn tệp chương'), docx)
    await waitFor(() => expect(screen.getByLabelText('Nội dung')).toHaveValue('A\n\nB'))
    expect(screen.getByLabelText('Số chương')).toHaveValue('12')
    expect(screen.getByLabelText('Tên chương')).toHaveValue('Gió nổi')
    expect(confirm).not.toHaveBeenCalled()
  })
  it('sửa chương có sẵn: không đổi số, tên có sẵn giữ nguyên, hỏi trước khi thay', async () => {
    h.readChapterFile.mockResolvedValue({ n: 12, title: 'Gió nổi', text: 'A\n\nB' })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'published', audio: null }} initial={{ n: 3, title: 'Cũ', paragraphs: ['x'] }} />)
    pick(screen.getByLabelText('Chọn tệp chương'), docx)
    await waitFor(() => expect(screen.getByLabelText('Nội dung')).toHaveValue('A\n\nB'))
    expect(screen.getByLabelText('Số chương')).toHaveValue('3')
    expect(screen.getByLabelText('Tên chương')).toHaveValue('Cũ')
    expect(confirm).toHaveBeenCalledWith('Thay nội dung hiện tại bằng nội dung tệp?')
  })
  it('bấm Hủy ở hộp hỏi: không đổi gì', async () => {
    h.readChapterFile.mockResolvedValue({ n: 12, title: 'Gió nổi', text: 'A\n\nB' })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<ChapterForm {...base} initial={{ n: 3, title: '', paragraphs: ['x'] }} />)
    pick(screen.getByLabelText('Chọn tệp chương'), docx)
    await waitFor(() => expect(confirm).toHaveBeenCalled())
    expect(screen.getByLabelText('Nội dung')).toHaveValue('x')
    expect(screen.getByLabelText('Tên chương')).toHaveValue('')
    expect(screen.getByLabelText('Số chương')).toHaveValue('3')
  })
  it('đang đọc tệp: khóa ô soạn để chữ gõ thêm không bị thay mà không hỏi', async () => {
    let done!: (v: unknown) => void
    h.readChapterFile.mockReturnValue(new Promise((r) => { done = r }))
    render(<ChapterForm {...base} initial={{ n: 5, title: '', paragraphs: [] }} />)
    pick(screen.getByLabelText('Chọn tệp chương'), docx)
    expect(screen.getByLabelText('Nội dung')).toHaveAttribute('readonly')
    expect(screen.getByLabelText('Tên chương')).toHaveAttribute('readonly')
    await act(async () => { done({ n: 12, title: 'Gió nổi', text: 'A' }) })
    expect(screen.getByLabelText('Nội dung')).not.toHaveAttribute('readonly')
    expect(screen.getByLabelText('Nội dung')).toHaveValue('A')
  })
  it('tệp lỗi: báo dưới nút, form giữ nguyên', async () => {
    h.readChapterFile.mockRejectedValue(new Error('Tệp lớn hơn 5MB'))
    render(<ChapterForm {...base} initial={{ n: 3, title: 'Cũ', paragraphs: ['x'] }} />)
    pick(screen.getByLabelText('Chọn tệp chương'), docx)
    expect(await screen.findByText('Tệp lớn hơn 5MB')).toBeInTheDocument()
    expect(screen.getByLabelText('Nội dung')).toHaveValue('x')
  })
  it('truyện tranh không có nút nhập tệp', () => {
    render(<ChapterForm {...base} type="comic" initial={{ n: 1, title: 'Chương', pageKeys: [] }} />)
    expect(screen.queryByLabelText('Chọn tệp chương')).toBeNull()
    expect(screen.queryByRole('button', { name: /Nhập từ tệp/ })).toBeNull()
  })
})

describe('ChapterForm sao lưu', () => {
  const base = { storyId: 's', storyTitle: 'T', type: 'text' as const, initial: { n: 1, title: 'Chương', paragraphs: ['a'] }, imageRemaining: 1e9, audioRemaining: 1e9 }
  const KEY = 'truyenoi:ban-sao:s:moi'
  const savedAt = '2026-12-13T05:30:00.000Z'
  beforeEach(() => localStorage.clear())
  it('có bản chưa lưu: hiện dải báo, Khôi phục điền lại form', async () => {
    localStorage.setItem(KEY, JSON.stringify({ n: '9', title: 'Bản cũ', text: 'X', savedAt }))
    render(<ChapterForm {...base} />)
    const d = new Date(savedAt), two = (x: number) => String(x).padStart(2, '0')
    expect(await screen.findByText(`Có bản chưa lưu lúc ${two(d.getHours())}:${two(d.getMinutes())}, ngày ${two(d.getDate())}/${two(d.getMonth() + 1)}.`)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Khôi phục' }))
    expect(screen.getByLabelText('Tên chương')).toHaveValue('Bản cũ')
    expect(screen.getByLabelText('Nội dung')).toHaveValue('X')
    expect(screen.getByLabelText('Số chương')).toHaveValue('9')
    expect(screen.queryByTestId('draft-backup')).toBeNull()
  })
  it('Bỏ: xóa bản sao lưu, form giữ dữ liệu server', async () => {
    localStorage.setItem(KEY, JSON.stringify({ n: '9', title: 'Bản cũ', text: 'X', savedAt }))
    render(<ChapterForm {...base} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Bỏ' }))
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(screen.getByLabelText('Tên chương')).toHaveValue('Chương')
    expect(screen.queryByTestId('draft-backup')).toBeNull()
  })
  it('lưu nháp thành công thì xóa bản sao lưu', async () => {
    h.apiFetch.mockResolvedValue({ id: 's:7' })
    render(<ChapterForm {...base} />)
    fireEvent.change(screen.getByLabelText('Tên chương'), { target: { value: 'Mới' } })
    await waitFor(() => expect(localStorage.getItem(KEY)).not.toBeNull(), { timeout: 2000 })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(router.replace).toHaveBeenCalled())
    expect(localStorage.getItem(KEY)).toBeNull()
  })
  it('rời trang khi còn thay đổi: truyện tranh đổi tên, chương chữ xóa audio đều bị hỏi', () => {
    const leave = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented }
    const comic = render(<ChapterForm {...base} type="comic" initial={{ n: 1, title: 'Chương', pageKeys: ['k'] }} pageUrls={['u']} />)
    expect(leave()).toBe(false)
    fireEvent.change(screen.getByLabelText('Tên chương'), { target: { value: 'Khác' } })
    expect(leave()).toBe(true)
    comic.unmount()
    render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'draft', audio: { n: 1, url: 'a.mp3', durationSec: 60, sizeBytes: 1000, narrator: 'x' } }} />)
    expect(leave()).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Xóa' }))
    expect(leave()).toBe(true)
  })
  it('cột xem trước là vùng có tên, dùng phím tới được để cuộn', () => {
    render(<ChapterForm {...base} />)
    expect(screen.getByRole('region', { name: 'Bản xem trước' })).toHaveAttribute('tabindex', '0')
  })
  it('truyện tranh không sao lưu', async () => {
    localStorage.setItem('truyenoi:ban-sao:s:moi', JSON.stringify({ n: '9', title: 'Bản cũ', text: 'X', savedAt }))
    render(<ChapterForm {...base} type="comic" initial={{ n: 1, title: 'Chương', pageKeys: [] }} />)
    await act(async () => {})
    expect(screen.queryByTestId('draft-backup')).toBeNull()
  })
})

describe('StoryForm ảnh bìa', () => {
  const form = () => <StoryForm genres={[]} imageRemaining={1e9} />
  it('khóa nút lưu trong lúc tải bìa', async () => {
    let done!: (k: string) => void
    h.uploadFile.mockReturnValue(new Promise((r) => { done = r }))
    render(form())
    pick(screen.getByLabelText('Chọn ảnh bìa'), file('a.webp', 'image/webp'))
    expect(screen.getByRole('button', { name: 'Tạo truyện' })).toBeDisabled()
    await act(async () => { done('cover/a') })
    expect(screen.getByRole('button', { name: 'Tạo truyện' })).toBeEnabled()
  })
  it('nén bìa trước, tải lên blob đã nén', async () => {
    const webp = new Blob(['w'], { type: 'image/webp' })
    h.compressImage.mockResolvedValue(webp)
    h.uploadFile.mockResolvedValue('cover/x')
    render(form())
    const png = file('a.png', 'image/png')
    pick(screen.getByLabelText('Chọn ảnh bìa'), png)
    await waitFor(() => expect(h.uploadFile).toHaveBeenCalled())
    expect(h.compressImage).toHaveBeenCalledWith(png, 'cover')
    expect(h.uploadFile.mock.calls[0].slice(0, 2)).toEqual(['cover', webp])
  })
  it('tệp không phải ảnh bị từ chối bằng tiếng Việt', async () => {
    render(form())
    pick(screen.getByLabelText('Chọn ảnh bìa'), file('a.pdf', 'application/pdf'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Chỉ nhận tệp ảnh')
    expect(h.uploadFile).not.toHaveBeenCalled()
  })
  it('thu hồi URL xem trước khi đổi bìa và khi rời trang', async () => {
    h.uploadFile.mockResolvedValue('cover/x')
    const { unmount } = render(form())
    const input = screen.getByLabelText('Chọn ảnh bìa')
    pick(input, file('a.webp', 'image/webp'))
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(1))
    pick(input, file('b.webp', 'image/webp'))
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:t0'))
    unmount()
    expect(revoke).toHaveBeenCalledWith('blob:t1')
  })
})

describe('PageUploader', () => {
  function Host({ start = [] }: { start?: PageItem[] }) {
    const [pages, setPages] = useState<PageItem[]>(start)
    return <PageUploader pages={pages} onChange={setPages} remainingBytes={1e9} storyId="s" />
  }
  it('tệp không phải ảnh được báo, ảnh hợp lệ vẫn thêm', async () => {
    h.uploadFile.mockResolvedValue('page/a')
    render(<Host />)
    fireEvent.change(screen.getByLabelText('Chọn ảnh trang'), { target: { files: [file('a.webp', 'image/webp'), file('ghi-chu.pdf', 'application/pdf')] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('ghi-chu.pdf: chỉ nhận tệp ảnh')
    expect(screen.getAllByTestId('page-item')).toHaveLength(1)
  })
  it('chương tối đa 300 trang, ảnh thừa bị bỏ qua', async () => {
    h.uploadFile.mockResolvedValue('page/n')
    const start = Array.from({ length: 299 }, (_, i) => ({ key: `page/${i}`, src: `/p/${i}` }))
    render(<Host start={start} />)
    fireEvent.change(screen.getByLabelText('Chọn ảnh trang'), { target: { files: [file('a.webp', 'image/webp'), file('b.webp', 'image/webp'), file('c.webp', 'image/webp')] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Chương tối đa 300 trang, đã bỏ qua 2 ảnh')
    expect(h.uploadFile).toHaveBeenCalledTimes(1)
  })
  it('presign bị giới hạn thì nút báo đang chờ máy chủ', async () => {
    h.uploadFile.mockImplementation((...a: unknown[]) => { (a[4] as () => void)(); return new Promise(() => {}) })
    render(<Host />)
    pick(screen.getByLabelText('Chọn ảnh trang'), file('a.webp', 'image/webp'))
    expect(await screen.findByRole('button', { name: 'Đang chờ máy chủ…' })).toBeDisabled()
  })
  it('đang tải trang: khóa xóa, chuyển, kéo thả; tải xong giữ cả trang cũ lẫn trang mới', async () => {
    let done!: (k: string) => void
    h.uploadFile.mockReturnValueOnce(new Promise((r) => { done = r }))
    const { container } = render(<Host start={[{ key: 'page/a', src: '/p/a' }, { key: 'page/b', src: '/p/b' }]} />)
    pick(screen.getByLabelText('Chọn ảnh trang'), file('c.webp', 'image/webp'))
    await waitFor(() => expect(h.uploadFile).toHaveBeenCalledTimes(1))
    for (const l of ['Xóa trang 1', 'Chuyển trang 1 sang phải']) expect(screen.getByRole('button', { name: l })).toBeDisabled()
    expect(screen.getAllByTestId('page-item')[0]).toHaveAttribute('draggable', 'false')
    // A second drop while the first batch uploads would be overwritten by the first batch's result.
    fireEvent.drop(container.querySelector('.border-dashed')!, { dataTransfer: { files: [file('d.webp', 'image/webp')] } })
    expect(h.uploadFile).toHaveBeenCalledTimes(1)
    await act(async () => { done('page/c') })
    await waitFor(() => expect(screen.getAllByTestId('page-item')).toHaveLength(3))
    expect(screen.getByRole('button', { name: 'Xóa trang 1' })).toBeEnabled()
  })
  it('xóa trang thu hồi URL của trang đó', async () => {
    h.uploadFile.mockResolvedValue('page/a')
    render(<Host />)
    pick(screen.getByLabelText('Chọn ảnh trang'), file('a.webp', 'image/webp'))
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa trang 1' }))
    expect(revoke).toHaveBeenCalledWith('blob:t0')
  })
})

describe('AudioField', () => {
  it('chỉ nhận MP3, M4A, WAV', () => {
    render(<AudioField value={null} onChange={() => {}} remainingBytes={5 * 1024 ** 2} storyId="s" />)
    const accept = screen.getByLabelText('Chọn tệp audio').getAttribute('accept')!.split(',')
    expect(accept).not.toContain('audio/*')
    expect(accept).toEqual(expect.arrayContaining(['.mp3', '.m4a', '.wav']))
  })
  it('hạn mức còn lại vẫn hiện sau khi đã chọn tệp', () => {
    render(<AudioField value={{ key: 'k', name: 'a.mp3', durationSec: 60, sizeBytes: 1024 ** 2, existing: false }} onChange={() => {}} remainingBytes={5 * 1024 ** 2} storyId="s" />)
    expect(screen.getByText(/Hạn mức audio còn 5 MB/)).toBeInTheDocument()
  })
  it('audio dài quá giới hạn bị từ chối trước khi nén', async () => {
    h.readDuration.mockResolvedValue(4000)
    render(<AudioField value={null} onChange={() => {}} remainingBytes={1e9} storyId="s" />)
    pick(screen.getByLabelText('Chọn tệp audio'), file('dai.wav', 'audio/wav'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Audio dài quá 65 phút, vượt 30MB sau khi nén')
    expect(h.compressAudio).not.toHaveBeenCalled()
    expect(h.uploadFile).not.toHaveBeenCalled()
  })
  it('nén MP3 rồi tải lên, bản nháp theo tệp đã nén', async () => {
    const mp3 = new Blob([new Uint8Array(500)], { type: 'audio/mpeg' })
    h.readDuration.mockResolvedValue(60)
    h.compressAudio.mockResolvedValue(mp3)
    h.uploadFile.mockResolvedValue('audio/k.mp3')
    const onChange = vi.fn()
    render(<AudioField value={null} onChange={onChange} remainingBytes={1e9} storyId="s" />)
    pick(screen.getByLabelText('Chọn tệp audio'), file('giong-doc.wav', 'audio/wav'))
    await waitFor(() => expect(onChange).toHaveBeenCalled())
    // The story decides who pays: an admin uploading for another author's chapter bills the owner.
    expect(h.uploadFile.mock.calls[0].slice(0, 4)).toEqual(['audio', mp3, 1e9, 's'])
    expect(onChange).toHaveBeenCalledWith({ key: 'audio/k.mp3', name: 'giong-doc.mp3', durationSec: 60, sizeBytes: 500, existing: false })
  })
  it('tệp sai đuôi bị từ chối', async () => {
    render(<AudioField value={null} onChange={() => {}} remainingBytes={1e9} storyId="s" />)
    pick(screen.getByLabelText('Chọn tệp audio'), file('a.ogg', 'audio/ogg'))
    expect(await screen.findByRole('alert')).toHaveTextContent('MP3, M4A hoặc WAV')
    expect(h.uploadFile).not.toHaveBeenCalled()
  })
})

describe('nhãn duyệt trên thẻ truyện khu tác giả', () => {
  const q = { usedBytes: 0, limitBytes: 1 }
  const s = (id: string, moderation: AuthorStory['moderation'], moderationNote: string | null = null) => ({
    id, slug: id, title: `Truyện ${id}`, type: 'text', status: 'ongoing', coverUrl: '/c.svg', author: { id: 'a', name: 'A' }, genres: [], chapterCount: 0, views: 0,
    followers: 0, rating: 0, ratingCount: 0, hasAudio: false, translated: false, editorPick: false, adult: false, summary: '', createdAt: '2026-12-13T00:00:00Z', updatedAt: '2026-12-13T00:00:00Z',
    draftCount: 0, moderation, moderationNote,
  }) satisfies AuthorStory
  it('chờ duyệt, bị từ chối kèm lý do, đã duyệt thì không có nhãn', () => {
    render(<AuthorDashboard data={{ storyCount: 3, publishedChapters: 0, totalViews: 0, image: q, audio: q, stories: [s('a', 'pending'), s('b', 'rejected', 'Trùng truyện khác'), s('c', 'approved')] }} />)
    const [a, b, c] = screen.getAllByTestId('author-story')
    expect(a).toHaveTextContent('Chờ duyệt')
    expect(b).toHaveTextContent('Bị từ chối: Trùng truyện khác')
    expect(c).not.toHaveTextContent(/Chờ duyệt|Bị từ chối/)
  })
})

describe('ChapterForm hẹn giờ', () => {
  const base = { storyId: 's', storyTitle: 'T', type: 'text' as const, initial: { n: 1, title: 'Chương', paragraphs: ['a'] }, imageRemaining: 1e9, audioRemaining: 1e9 }
  const vnIn = (ms: number) => toVnInput(new Date(Date.now() + ms).toISOString())
  const calls = () => h.apiFetch.mock.calls.map((c) => [c[0], c[2].method, c[2].body])
  const scheduled = { id: 'c1', status: 'scheduled' as const, scheduledAt: '2026-12-20T01:00:00.000Z', audio: null }

  it('bật hẹn giờ: nút chính là Hẹn đăng; giờ quá sớm báo ở ô, không gọi API', () => {
    render(<ChapterForm {...base} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hẹn giờ đăng' }))
    fireEvent.change(screen.getByLabelText('Giờ đăng (giờ Việt Nam)'), { target: { value: vnIn(60_000) } })
    fireEvent.click(screen.getByRole('button', { name: 'Hẹn đăng' }))
    expect(screen.getByText('Chọn giờ sau hiện tại ít nhất 5 phút')).toBeInTheDocument()
    expect(h.apiFetch).not.toHaveBeenCalled()
  })
  it('chương mới: tạo rồi hẹn giờ theo giờ Việt Nam, về trang quản lý', async () => {
    h.apiFetch.mockResolvedValue({ id: 's:7' })
    render(<ChapterForm {...base} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hẹn giờ đăng' }))
    const v = vnIn(2 * 3_600_000)
    fireEvent.change(screen.getByLabelText('Giờ đăng (giờ Việt Nam)'), { target: { value: v } })
    fireEvent.click(screen.getByRole('button', { name: 'Hẹn đăng' }))
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/tac-gia/truyen/s'))
    expect(calls().map((c) => c[0])).toEqual(['/api/v1/author/stories/s/chapters', '/api/v1/author/chapters/s:7/schedule'])
    expect(calls()[1].slice(1)).toEqual(['POST', JSON.stringify({ at: fromVnInput(v) })])
  })
  it('chương đang hẹn: ô bật sẵn đúng giờ; Lưu nháp lưu rồi hủy hẹn', async () => {
    h.apiFetch.mockResolvedValue({ id: 'c1' })
    render(<ChapterForm {...base} chapter={scheduled} />)
    expect(screen.getByRole('checkbox', { name: 'Hẹn giờ đăng' })).toBeChecked()
    expect(screen.getByLabelText('Giờ đăng (giờ Việt Nam)')).toHaveValue('2026-12-20T08:00')
    fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(router.refresh).toHaveBeenCalled())
    expect(calls().map((c) => [c[0], c[1]])).toEqual([['/api/v1/author/chapters/c1', 'PATCH'], ['/api/v1/author/chapters/c1/schedule', 'DELETE']])
  })
  it('chương đang hẹn, bỏ hẹn rồi Đăng chương: đăng ngay', async () => {
    h.apiFetch.mockResolvedValue({ id: 'c1' })
    render(<ChapterForm {...base} chapter={scheduled} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hẹn giờ đăng' }))
    fireEvent.click(screen.getByRole('button', { name: 'Đăng chương' }))
    await waitFor(() => expect(router.push).toHaveBeenCalled())
    expect(calls().map((c) => [c[0], c[1]])).toEqual([['/api/v1/author/chapters/c1', 'PATCH'], ['/api/v1/author/chapters/c1/publish', 'POST']])
  })
  it('chương đã đăng không có ô hẹn giờ', () => {
    render(<ChapterForm {...base} chapter={{ id: 'c1', status: 'published', audio: null }} />)
    expect(screen.queryByRole('checkbox', { name: 'Hẹn giờ đăng' })).toBeNull()
  })
})

describe('StoryForm nhãn 18+', () => {
  const genres = [{ slug: 'ngon-tinh', name: 'Ngôn tình' }]
  const detail = { id: 's9' }
  it('tạo truyện: mặc định không tích; tích thì gửi adult: true', async () => {
    h.apiFetch.mockResolvedValueOnce([]).mockResolvedValue(detail) // no story with this title yet
    render(<StoryForm genres={genres} imageRemaining={1e9} />)
    const box = screen.getByRole('checkbox', { name: 'Truyện có nội dung 18+' })
    expect(box).toHaveAttribute('aria-checked', 'false')
    fireEvent.change(screen.getByLabelText('Tên truyện'), { target: { value: 'Truyện Mới' } })
    fireEvent.click(screen.getAllByTestId('genre-chip')[0])
    fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: 'Tạo truyện' }))
    await waitFor(() => expect(h.apiFetch).toHaveBeenCalledTimes(2))
    expect(JSON.parse(h.apiFetch.mock.calls[1][2].body)).toMatchObject({ title: 'Truyện Mới', adult: true })
  })
  it('sửa truyện: nhận cờ có sẵn, bỏ tích thì gửi adult: false', async () => {
    h.apiFetch.mockResolvedValue(detail)
    render(<StoryForm genres={genres} imageRemaining={1e9} storyId="s9" initial={{ title: 'T', type: 'text', translated: false, genres: ['ngon-tinh'], status: 'ongoing', description: '', coverKey: null, adult: true }} />)
    const box = screen.getByRole('checkbox', { name: 'Truyện có nội dung 18+' })
    expect(box).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    await waitFor(() => expect(h.apiFetch).toHaveBeenCalled())
    expect(h.apiFetch.mock.calls[0][0]).toBe('/api/v1/author/stories/s9')
    expect(JSON.parse(h.apiFetch.mock.calls[0][2].body)).toMatchObject({ adult: false })
  })
})

describe('StoryForm khóa loại truyện', () => {
  const initial = { title: 'T', type: 'text' as const, translated: false, genres: [], status: 'ongoing' as const, description: '', coverKey: null }
  it('truyện đã có chương: không chọn được loại khác', () => {
    render(<StoryForm genres={[]} imageRemaining={1e9} storyId="s" initial={initial} typeLocked />)
    expect(screen.getByRole('button', { name: 'Truyện tranh' })).toBeDisabled()
    expect(screen.getByText('Truyện đã có chương nên không đổi được loại truyện.')).toBeInTheDocument()
  })
  it('chưa có chương: đổi được', () => {
    render(<StoryForm genres={[]} imageRemaining={1e9} storyId="s" initial={initial} />)
    expect(screen.getByRole('button', { name: 'Truyện tranh' })).toBeEnabled()
  })
})
