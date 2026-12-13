import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { zipSync } from 'fflate'
import { useState } from 'react'
import { PageUploader, type PageItem } from '@/components/author/PageUploader'
import { readZipPages, ZIP_MAX } from '@/components/author/zipPages'

const h = vi.hoisted(() => ({ uploadFile: vi.fn(), compressImage: vi.fn() }))
vi.mock('@/components/author/uploadFile', async (orig) => ({ ...(await orig<typeof import('@/components/author/uploadFile')>()), uploadFile: (...a: unknown[]) => h.uploadFile(...a) }))
vi.mock('@/components/author/compress', async (orig) => ({ ...(await orig<typeof import('@/components/author/compress')>()), compressImage: (...a: unknown[]) => h.compressImage(...a) }))

const bytes = (s: string) => new TextEncoder().encode(s)
const zipFile = (entries: Record<string, Uint8Array>, name = 'chuong.zip') => new File([zipSync(entries)], name, { type: 'application/zip' })
// A Mac-made zip: resource forks under __MACOSX, a hidden .DS_Store, a folder entry and a note beside the pages.
const messy = () => zipFile({
  'chuong-1/10.png': bytes('ten'), 'chuong-1/2.jpg': bytes('two'), 'chuong-1/': new Uint8Array(),
  '__MACOSX/chuong-1/._2.jpg': bytes('fork'), 'chuong-1/.DS_Store': bytes('ds'), 'chuong-1/ghi-chu.txt': bytes('note'), 'chuong-1/1.JPEG': bytes('one'),
})

describe('readZipPages', () => {
  it('chỉ lấy ảnh thật, bỏ __MACOSX, tệp ẩn, thư mục, tệp khác; sắp theo tên tự nhiên', async () => {
    const files = await readZipPages(messy())
    expect(files.map((f) => [f.name, f.type])).toEqual([['1.JPEG', 'image/jpeg'], ['2.jpg', 'image/jpeg'], ['10.png', 'image/png']])
    expect(await files[1].text()).toBe('two')
  })
  it.each([
    ['không có ảnh', () => zipFile({ 'a.txt': bytes('x') }), 'Tệp zip không có ảnh nào'],
    ['không phải zip', () => new File(['khong phai zip'], 'a.zip'), 'Không đọc được tệp zip này'],
    ['quá 200MB', () => Object.defineProperty(zipFile({ '1.png': bytes('x') }), 'size', { value: ZIP_MAX + 1 }), 'Tệp zip lớn hơn 200MB'],
  ])('%s', async (_, make, msg) => { await expect(readZipPages(make())).rejects.toThrow(msg) })
})

describe('PageUploader nhập từ zip', () => {
  function Host() {
    const [pages, setPages] = useState<PageItem[]>([])
    return <PageUploader pages={pages} onChange={setPages} remainingBytes={1e9} storyId="s" />
  }
  beforeEach(() => {
    h.compressImage.mockReset().mockImplementation(async (f: Blob) => f)
    h.uploadFile.mockReset().mockImplementation(async () => `page/${h.uploadFile.mock.calls.length}`)
    URL.createObjectURL = vi.fn(() => 'blob:x')
  })
  it('ảnh trong zip đi qua nén và tải lên theo thứ tự tên', async () => {
    render(<Host />)
    fireEvent.change(screen.getByLabelText('Chọn tệp zip'), { target: { files: [messy()] } })
    await waitFor(() => expect(screen.getAllByTestId('page-item')).toHaveLength(3))
    expect(h.compressImage.mock.calls.map((c) => (c[0] as File).name)).toEqual(['1.JPEG', '2.jpg', '10.png'])
    expect(h.uploadFile).toHaveBeenCalledTimes(3)
  })
  it('zip lỗi: báo lỗi, không tải gì', async () => {
    render(<Host />)
    fireEvent.change(screen.getByLabelText('Chọn tệp zip'), { target: { files: [zipFile({ 'a.txt': bytes('x') })] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Tệp zip không có ảnh nào')
    expect(h.uploadFile).not.toHaveBeenCalled()
  })
})
