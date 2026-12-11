import { resetMockState } from '@/server/mock/repo'
import { getAudioNeighbours, getChapter, getChapterAudio, listChapters } from '@/server/services/chapters'

beforeEach(resetMockState)

it('danh sách chương 50/trang, tìm theo số đầu', async () => {
  const r = await listChapters('kiem-tam-van-dao', { q: '31' })
  expect(r!.items.length).toBeGreaterThan(0)
  expect(r!.items.every(c => String(c.n).startsWith('31'))).toBe(true)
  expect((await listChapters('kiem-tam-van-dao'))!.items).toHaveLength(50)
})
it('sắp xếp giảm dần', async () => { expect((await listChapters('kiem-tam-van-dao', { sort: 'desc' }))!.items[0].n).toBe(500) })
it('truyện không có thì null', async () => { expect(await listChapters('khong-co')).toBeNull() })
it('chương ngoài phạm vi trả null', async () => { expect(await getChapter('kiem-tam-van-dao', 0)).toBeNull(); expect(await getChapter('kiem-tam-van-dao', 501)).toBeNull() })
it('chương chữ có đoạn văn, prev/next', async () => {
  const c = await getChapter('kiem-tam-van-dao', 1)
  expect(c!.kind).toBe('text')
  if (c!.kind === 'text') expect(c!.paragraphs.length).toBeGreaterThan(0)
  expect([c!.prevN, c!.nextN]).toEqual([null, 2])
})
it('chương truyện tranh có 8 trang', async () => {
  const c = await getChapter('hai-tac-bien-suong', 1)
  expect(c!.kind).toBe('comic')
  if (c!.kind === 'comic') expect(c!.pages).toHaveLength(8)
})
it('audio chỉ ở chương có audio', async () => {
  expect(await getChapterAudio('kiem-tam-van-dao', 3)).toMatchObject({ n: 3, durationSec: 60, sizeBytes: 480044, narrator: 'Thanh Phong' })
  expect(await getChapterAudio('kiem-tam-van-dao', 1)).toBeNull()
})

it('tìm chương theo tên không dấu', async () => {
  const r = await listChapters('kiem-tam-van-dao', { q: 'GIO noi', pageSize: 100 })
  expect(r!.items.length).toBeGreaterThan(0)
  expect(r!.items.every(c => c.title === 'Gió nổi')).toBe(true)
})

it('chương audio kề bỏ qua chương không có audio', async () => {
  expect(await getAudioNeighbours('kiem-tam-van-dao', 2)).toEqual({ prevN: null, nextN: 3 })
  expect(await getAudioNeighbours('kiem-tam-van-dao', 3)).toEqual({ prevN: 2, nextN: 5 })
  expect(await getAudioNeighbours('kiem-tam-van-dao', 500)).toEqual({ prevN: 498, nextN: null })
})
