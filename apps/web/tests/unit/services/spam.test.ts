import { getRepo } from '@/server/repo'
import { resetMockState } from '@/server/mock/repo'
import { addComment } from '@/server/services/comments'
import { saveReview } from '@/server/services/reviews'

beforeEach(resetMockState)

const KIEM_TAM = 'kiem-tam-van-dao'
// u1 has read progress here and does not own it, so u1 may review it.
const READ = 'tho-san-bong-dem'
const SAME = { status: 400, code: 'VALIDATION_ERROR', message: 'Bạn vừa gửi nội dung này, hãy viết nội dung khác' }
const LINKS = { status: 400, code: 'VALIDATION_ERROR', message: 'Nội dung có quá nhiều đường link (tối đa 2)' }

it('bình luận trùng nguyên văn của chính mình trong 10 phút bị từ chối, ở truyện khác hay trả lời cũng vậy', async () => {
  const c = await addComment(KIEM_TAM, 'u1', { body: 'Hay quá trời' })
  await expect(addComment(KIEM_TAM, 'u1', { body: '  Hay quá trời ' })).rejects.toMatchObject(SAME)
  await expect(addComment(READ, 'u1', { body: 'Hay quá trời' })).rejects.toMatchObject(SAME)
  await expect(addComment(KIEM_TAM, 'u1', { body: 'Hay quá trời', parentId: c.id })).rejects.toMatchObject(SAME)
  // Someone else may say the same thing; a different text is fine.
  await expect(addComment(KIEM_TAM, 'u-kiem-khach', { body: 'Hay quá trời' })).resolves.toMatchObject({ body: 'Hay quá trời' })
  await expect(addComment(KIEM_TAM, 'u1', { body: 'Hay quá trời!' })).resolves.toMatchObject({ body: 'Hay quá trời!' })
})

it('quá 10 phút thì gửi lại được nội dung cũ', async () => {
  const s = (await getRepo().findStoryBySlug(KIEM_TAM))!
  await getRepo().insertComment({ storyId: s.id, parentId: null, user: { id: 'u1', name: 'x', avatarUrl: null }, body: 'Chào cả nhà', chapterN: null, createdAt: new Date(Date.now() - 11 * 60_000).toISOString() })
  await expect(addComment(KIEM_TAM, 'u1', { body: 'Chào cả nhà' })).resolves.toMatchObject({ body: 'Chào cả nhà' })
})

it('quá 2 đường link bị từ chối, 2 link thì được', async () => {
  await expect(addComment(KIEM_TAM, 'u1', { body: 'xem https://a.vn và www.b.vn, cả HTTP://c.vn nữa' })).rejects.toMatchObject(LINKS)
  await expect(saveReview(READ, 'u1', { stars: 5, body: 'https://a.vn http://b.vn www.c.vn' })).rejects.toMatchObject(LINKS)
  await expect(addComment(KIEM_TAM, 'u1', { body: 'nguồn https://www.a.vn/x và www.b.vn' })).resolves.toBeTruthy()
})

it('nhận xét đánh giá: trùng bình luận vừa gửi thì bị từ chối; sửa số sao giữ nguyên nhận xét thì được', async () => {
  await addComment(KIEM_TAM, 'u1', { body: 'Truyện cuốn' })
  await expect(saveReview(READ, 'u1', { stars: 5, body: 'Truyện cuốn' })).rejects.toMatchObject(SAME)
  await saveReview(READ, 'u1', { stars: 5, body: 'Vẽ đẹp, cốt truyện ổn' })
  await expect(saveReview(READ, 'u1', { stars: 4, body: 'Vẽ đẹp, cốt truyện ổn' })).resolves.toMatchObject({ stars: 4 })
  // A comment repeating the review just written is refused too; an empty review body is never checked.
  await expect(addComment(KIEM_TAM, 'u1', { body: 'Vẽ đẹp, cốt truyện ổn' })).rejects.toMatchObject(SAME)
  await expect(saveReview(READ, 'u1', { stars: 3 })).resolves.toMatchObject({ stars: 3, body: '' })
})
