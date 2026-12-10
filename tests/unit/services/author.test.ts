import { resetMockState } from '@/server/mock/repo'
import { createChapter, createStory, getAuthorDashboard, listAuthorChapters, publishChapter, removeChapterAudio, setChapterAudio, updateChapter, updateStory } from '@/server/services/author'
import { getChapterAudio, listChapters } from '@/server/services/chapters'
import { getStory } from '@/server/services/stories'

beforeEach(resetMockState)

const storyInput = { title: 'Truyện Mới', type: 'text' as const, translated: false, genres: ['tien-hiep'], status: 'ongoing' as const, description: 'mô tả', coverKey: null }

it('sửa truyện người khác bị cấm', async () => { await expect(updateStory('hai-tac-id', 'u-khac', { title: 'x' })).rejects.toMatchObject({ code: 'FORBIDDEN' }) })
it('trùng số chương', async () => { await expect(createChapter('kiem-tam-id', 'u1', { n: 1, title: 'x', paragraphs: ['a'] })).rejects.toMatchObject({ code: 'CONFLICT' }) })
it('truyện không có', async () => { await expect(updateStory('khong-co', 'u1', {})).rejects.toMatchObject({ code: 'NOT_FOUND' }) })
it('tạo truyện kiểm tra thể loại 1–4', async () => {
  await expect(createStory('u1', { ...storyInput, genres: [] })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  const s = await createStory('u1', storyInput)
  expect(s.slug).toBe('truyen-moi')
  expect((await createStory('u1', storyInput)).slug).toBe('truyen-moi-2')
})
it('nháp không hiện cho người đọc cho đến khi đăng', async () => {
  const c = await createChapter('kiem-tam-id', 'u1', { n: 501, title: 'Mới', paragraphs: ['a'] })
  expect(c.status).toBe('draft')
  expect((await listChapters('kiem-tam-van-dao', { sort: 'desc' }))!.items[0].n).toBe(500)
  expect((await listAuthorChapters('kiem-tam-id', 'u1')).items[0]).toMatchObject({ n: 501, status: 'draft' })
  expect((await publishChapter(c.id, 'u1')).status).toBe('published')
  const s = await getStory('kiem-tam-van-dao', null)
  expect(s!.chapterCount).toBe(501)
  expect(s!.latestChapters[0].n).toBe(501)
})
it('sửa chương, đổi số trùng bị cấm', async () => {
  const c = await createChapter('kiem-tam-id', 'u1', { n: 501, title: 'Mới', paragraphs: ['a'] })
  expect((await updateChapter(c.id, 'u1', { title: 'Đổi' })).title).toBe('Đổi')
  await expect(updateChapter(c.id, 'u1', { n: 2 })).rejects.toMatchObject({ code: 'CONFLICT' })
})
it('audio: đặt, gỡ, truyện tranh bị từ chối', async () => {
  const id = 'kiem-tam-id:1'
  await setChapterAudio(id, 'u1', { key: '/mock/audio/sample.wav', durationSec: 30, sizeBytes: 1000 })
  expect((await getChapterAudio('kiem-tam-van-dao', 1))!.sizeBytes).toBe(1000)
  await removeChapterAudio(id, 'u1')
  expect(await getChapterAudio('kiem-tam-van-dao', 1)).toBeNull()
  await expect(setChapterAudio('hai-tac-id:1', 'u1', { key: 'k', durationSec: 1, sizeBytes: 1 })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  await expect(setChapterAudio(id, 'u1', { key: 'k', durationSec: 1, sizeBytes: 999_999_999 })).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED', status: 413 })
})
it('bảng điều khiển tác giả', async () => {
  const d = await getAuthorDashboard('u1')
  expect(d.storyCount).toBe(2)
  expect(d.stories.map(s => s.id).sort()).toEqual(['hai-tac-id', 'kiem-tam-id'])
  expect(d.audio.usedBytes).toBeGreaterThan(0)
})

it('khách chưa đăng nhập: 401 ở mọi thao tác tác giả', async () => {
  await expect(updateStory('kiem-tam-id', null, {})).rejects.toMatchObject({ code: 'UNAUTHENTICATED', status: 401 })
  await expect(createChapter('kiem-tam-id', null, { n: 9999, title: 'x', paragraphs: ['a'] })).rejects.toMatchObject({ status: 401 })
  await expect(listAuthorChapters('kiem-tam-id', null)).rejects.toMatchObject({ status: 401 })
  await expect(publishChapter('kiem-tam-id:1', null)).rejects.toMatchObject({ status: 401 })
  await expect(removeChapterAudio('kiem-tam-id:3', null)).rejects.toMatchObject({ status: 401 })
  await expect(getAuthorDashboard(null)).rejects.toMatchObject({ status: 401 })
})
it('admin sửa được truyện người khác', async () => {
  expect((await updateStory('hai-tac-id', 'u-thu-ha', { title: 'Admin sửa' })).title).toBe('Admin sửa')
})
it('hasAudio chỉ tính chương đã đăng', async () => {
  const s = await createStory('u1', storyInput)
  const row = await createChapter(`${(await getStory(s.slug, null))!.id}`, 'u1', { n: 1, title: 'a', paragraphs: ['a'] })
  await setChapterAudio(row.id, 'u1', { key: 'k', durationSec: 1, sizeBytes: 1 })
  expect((await getStory(s.slug, null))!.hasAudio).toBe(false)
  await publishChapter(row.id, 'u1')
  expect((await getStory(s.slug, null))!.hasAudio).toBe(true)
})
it('AuthorRef của truyện mới khớp cách dựng id của dữ liệu mẫu', async () => {
  const s = await createStory('u1', storyInput)
  expect(s.author).toEqual({ id: 'a-minh-an', name: 'Minh An' })
})
