import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { BulkImport } from '@/components/author/BulkImport'
import { ApiClientError } from '@truyenoi/api/client'

const h = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@truyenoi/api/client', async (orig) => ({ ...(await orig<typeof import('@truyenoi/api/client')>()), apiFetch: (...a: unknown[]) => h.apiFetch(...a) }))

beforeEach(() => { h.apiFetch.mockReset().mockResolvedValue({ id: 'x' }) })

const txt = (name: string, body: string) => new File([body], name, { type: 'text/plain' })
const BOOK = 'Lời tựa\nChương 3: Ba\nĐoạn ba.\nChương 4: Bốn\nMột hai ba.\nChương 4: Bốn lặp\nX\nChương 5\n'
const rows = () => screen.getAllByTestId('import-row')
const box = (n: number, i = 0) => screen.getAllByRole('checkbox', { name: `Chọn chương ${n}` })[i]
const pickFiles = async (...files: File[]) => {
  fireEvent.change(screen.getByLabelText('Chọn tệp truyện'), { target: { files } })
  await screen.findAllByTestId('import-row')
}
const bodies = () => h.apiFetch.mock.calls.map((c) => JSON.parse(c[2].body))

it('xem trước: số, tên, số chữ; trùng có sẵn, trùng trong tệp, rỗng, lời tựa bị bỏ chọn', async () => {
  render(<BulkImport storyId="s" existing={[1, 2, 3]} />)
  await pickFiles(txt('bo-truyen.txt', BOOK), txt('ngoai-truyen.txt', 'Không có tiêu đề nào.'))
  // Unnumbered parts are numbered after every number already used, so they never take a real chapter's number.
  expect(rows().map((r) => r.textContent)).toEqual([
    expect.stringContaining('Chương 6: bo-truyen'),
    expect.stringContaining('Chương 3: Ba'), expect.stringContaining('Chương 4: Bốn'), expect.stringContaining('Chương 4: Bốn lặp'),
    expect.stringContaining('Chương 5: Chương 5'), expect.stringContaining('Chương 7: ngoai-truyen'),
  ])
  expect(within(rows()[0]).getByText('Phần trước chương đầu tiên')).toBeInTheDocument()
  expect(within(rows()[1]).getByText('Trùng chương đã có')).toBeInTheDocument()
  expect(within(rows()[3]).getByText('Trùng số trong tệp')).toBeInTheDocument()
  expect(within(rows()[4]).getByText('Không có nội dung')).toBeInTheDocument()
  expect(within(rows()[2]).getByText('3 chữ')).toBeInTheDocument()
  expect([box(6), box(3), box(4, 0), box(4, 1), box(5), box(7)].map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true', 'false', 'false', 'true'])
  expect(screen.getByRole('button', { name: 'Tạo 2 chương nháp' })).toBeEnabled()
})

it('tạo lần lượt đúng thân; dòng lỗi giữ lỗi, bấm lại chỉ gửi dòng lỗi', async () => {
  h.apiFetch.mockResolvedValueOnce({ id: 'a' }).mockRejectedValueOnce(new ApiClientError(409, 'CONFLICT', 'Số chương đã tồn tại'))
  render(<BulkImport storyId="s" existing={[]} />)
  await pickFiles(txt('a.txt', 'Chương 1: Một\nA\n\nB\nChương 2: Hai\nC'))
  fireEvent.click(screen.getByRole('button', { name: 'Tạo 2 chương nháp' }))
  await waitFor(() => expect(within(rows()[1]).getByText('Số chương đã tồn tại')).toBeInTheDocument())
  expect(h.apiFetch.mock.calls.map((c) => [c[0], c[2].method])).toEqual([['/api/v1/author/stories/s/chapters', 'POST'], ['/api/v1/author/stories/s/chapters', 'POST']])
  expect(bodies()).toEqual([{ n: 1, title: 'Một', paragraphs: ['A', 'B'] }, { n: 2, title: 'Hai', paragraphs: ['C'] }])
  expect(within(rows()[0]).getByText('Đã tạo')).toBeInTheDocument()
  expect(box(1)).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Tạo 1 chương nháp' }))
  await waitFor(() => expect(within(rows()[1]).getByText('Đã tạo')).toBeInTheDocument())
  expect(bodies()[2]).toEqual({ n: 2, title: 'Hai', paragraphs: ['C'] })
})

it('bỏ chọn tay thì không gửi dòng đó', async () => {
  render(<BulkImport storyId="s" existing={[]} />)
  await pickFiles(txt('a.txt', 'Chương 1: Một\nA\nChương 2: Hai\nC'))
  fireEvent.click(box(1))
  fireEvent.click(screen.getByRole('button', { name: 'Tạo 1 chương nháp' }))
  await waitFor(() => expect(h.apiFetch).toHaveBeenCalledTimes(1))
  expect(bodies()[0].n).toBe(2)
})

it('quá 500 chương được chọn: nút tắt, có lời báo', async () => {
  render(<BulkImport storyId="s" existing={[]} />)
  await pickFiles(txt('a.txt', Array.from({ length: 501 }, (_, i) => `Chương ${i + 1}\nNội dung`).join('\n')))
  expect(screen.getByRole('button', { name: 'Tạo 501 chương nháp' })).toBeDisabled()
  expect(screen.getByText('Tối đa 500 chương mỗi lần')).toBeInTheDocument()
})

it('tệp lỗi được báo theo tên, tệp khác vẫn đọc', async () => {
  render(<BulkImport storyId="s" existing={[]} />)
  await pickFiles(txt('a.doc', 'x'), txt('b.txt', 'Chương 1\nA'))
  expect(screen.getByRole('alert')).toHaveTextContent('a.doc: Chỉ nhận tệp .txt hoặc .docx')
  expect(rows()).toHaveLength(1)
})

it('chọn lại tệp sau khi tạo: chương vừa tạo bị báo trùng, không chọn sẵn', async () => {
  render(<BulkImport storyId="s" existing={[]} />)
  await pickFiles(txt('a.txt', 'Chương 1: Một\nA.\n'))
  fireEvent.click(screen.getByRole('button', { name: 'Tạo 1 chương nháp' }))
  await waitFor(() => expect(h.apiFetch).toHaveBeenCalledTimes(1))
  await waitFor(() => expect(screen.getByLabelText('Chọn tệp truyện')).toBeEnabled())
  fireEvent.change(screen.getByLabelText('Chọn tệp truyện'), { target: { files: [txt('a.txt', 'Chương 1: Một\nA.\n')] } })
  await waitFor(() => expect(within(rows()[0]).getByText('Trùng chương đã có')).toBeInTheDocument())
  expect(box(1).getAttribute('aria-checked')).toBe('false')
})
