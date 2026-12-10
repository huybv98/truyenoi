import { resetMockState } from '@/server/mock/repo'
import { addComment, listComments, reportComment, toggleLike } from '@/server/services/comments'
import { getStory } from '@/server/services/stories'

beforeEach(resetMockState)

it('liệt kê bình luận kèm trả lời', async () => {
  const r = await listComments('kiem-tam-van-dao')
  expect(r!.items.some(c => c.replies.length > 0)).toBe(true)
})
it('lọc theo chương và xếp theo thích', async () => {
  expect((await listComments('kiem-tam-van-dao', { chapter: 312 }))!.items.every(c => c.chapterN === 312)).toBe(true)
  const top = (await listComments('kiem-tam-van-dao', { sort: 'top' }))!.items.map(c => c.likes)
  expect(top).toEqual([...top].sort((a, b) => b - a))
})
it('thêm bình luận, trả lời một cấp, đếm tăng', async () => {
  const before = (await getStory('kiem-tam-van-dao', null))!.commentCount
  const c = await addComment('kiem-tam-van-dao', 'u1', { body: ' xin chào ' })
  expect(c.body).toBe('xin chào')
  const reply = await addComment('kiem-tam-van-dao', 'u1', { body: 'trả lời', parentId: c.id })
  const deeper = await addComment('kiem-tam-van-dao', 'u1', { body: 'sâu hơn', parentId: reply.id })
  const found = (await listComments('kiem-tam-van-dao'))!.items.find(x => x.id === c.id)!
  expect(found.replies.map(r => r.id)).toEqual([reply.id, deeper.id])
  expect((await getStory('kiem-tam-van-dao', null))!.commentCount).toBe(before + 3)
})
it('bình luận rỗng hoặc khách bị từ chối', async () => {
  await expect(addComment('kiem-tam-van-dao', 'u1', { body: '  ' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  await expect(addComment('kiem-tam-van-dao', null, { body: 'x' })).rejects.toMatchObject({ status: 401 })
})
it('thích và bỏ thích', async () => {
  const id = (await listComments('kiem-tam-van-dao'))!.items[0].id
  const a = await toggleLike(id, 'u1', true)
  expect(a.likedByViewer).toBe(true)
  expect((await toggleLike(id, 'u1', true)).likes).toBe(a.likes)
  expect((await toggleLike(id, 'u1', false)).likes).toBe(a.likes - 1)
  expect((await listComments('kiem-tam-van-dao', { viewerId: 'u1' }))!.items.find(c => c.id === id)!.likedByViewer).toBe(false)
})

it('báo cáo bình luận', async () => {
  const id = (await listComments('kiem-tam-van-dao'))!.items[0].id
  await expect(reportComment(id, 'u1', ' spam ')).resolves.toBeUndefined()
  await expect(reportComment(id, null, 'spam')).rejects.toMatchObject({ status: 401 })
  await expect(reportComment(id, 'u1', '  ')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  await expect(reportComment('khong-co', 'u1', 'spam')).rejects.toMatchObject({ code: 'NOT_FOUND' })
})
