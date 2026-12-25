import { resetMockState } from '@/server/mock/repo'
import { getRepo } from '@/server/repo'
import { setBlocked } from '@/server/services/blocks'
import { addComment, countChapterComments, countVisibleComments, listComments, listCommentsWithCount, reportComment, toggleLike } from '@/server/services/comments'
import { getStory } from '@/server/services/stories'

beforeEach(resetMockState)
afterEach(() => { vi.restoreAllMocks() })

it('liệt kê bình luận kèm trả lời', async () => {
  const r = await listComments('kiem-tam-van-dao')
  expect(r!.items.some(c => c.replies.length > 0)).toBe(true)
})
it('lọc theo chương và xếp theo thích', async () => {
  expect((await listComments('kiem-tam-van-dao', { chapter: 312 }))!.items.every(c => c.chapterN === 312)).toBe(true)
  const top = (await listComments('kiem-tam-van-dao', { sort: 'top' }))!.items.map(c => c.likes)
  expect(top).toEqual([...top].sort((a, b) => b - a))
})
it('số cạnh danh sách của API: tính cả trả lời, là số mà trang bình luận của web hiện', async () => {
  const slug = 'kiem-tam-van-dao'
  const root = await addComment(slug, 'u-lam-nhi', { body: 'gốc', chapterN: 312 })
  await addComment(slug, 'u-hoang-long', { body: 'trả lời', parentId: root.id })
  const story = async () => (await getStory(slug, null))!
  const count = async (chapter?: number, viewerId: string | null = null) => (await listCommentsWithCount(slug, { chapter, viewerId }))!.commentCount
  expect(await count()).toBe((await story()).commentCount)
  const inChapter = await countChapterComments((await story()).id, 312, null)
  expect([await count(312), inChapter > (await listComments(slug, { chapter: 312 }))!.total]).toEqual([inChapter, true])

  await setBlocked('u1', 'u-lam-nhi', true)
  expect(await count(312, 'u1')).toBe(inChapter - 2)
  expect(await count(undefined, 'u1')).toBe(await countVisibleComments(await story(), 'u1'))
  expect(await count(undefined, 'u1')).toBeLessThan((await story()).commentCount)
  expect(await listCommentsWithCount('khong-co')).toBeNull()
})
it('trang và số của nó: tìm truyện một lần, đếm không chờ trang', async () => {
  const repo = getRepo()
  const find = vi.spyOn(repo, 'findStoryBySlug')
  const count = vi.spyOn(repo, 'countComments')
  const list = repo.listCommentPage.bind(repo)
  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  const page = vi.spyOn(repo, 'listCommentPage').mockImplementation(async (...args) => { await held; return list(...args) })
  const answer = listCommentsWithCount('kiem-tam-van-dao', { viewerId: 'u1' })
  try {
    await vi.waitFor(() => expect(page).toHaveBeenCalled())
    await vi.waitFor(() => expect(count).toHaveBeenCalled())
  } finally { release() }
  expect((await answer)!.items.length).toBeGreaterThan(0)
  expect(find).toHaveBeenCalledOnce()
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

describe('bình luận vừa bị xóa giữa lúc kiểm tra và ghi', () => {
  // The service saw the comment, then a moderator deleted it before the write: the write must say 404, not crash with 500.
  async function vanished() {
    const root = (await listComments('kiem-tam-van-dao'))!.items[0]
    const ghost = { ...(await getRepo().findComment(root.id))!, id: 'da-bi-xoa', parentId: null }
    vi.spyOn(getRepo(), 'findComment').mockResolvedValue(ghost)
    return ghost.id
  }

  it('thích hoặc bỏ thích là 404', async () => {
    const id = await vanished()
    await expect(toggleLike(id, 'u1', true)).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
    await expect(toggleLike(id, 'u1', false)).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
  })
  it('trả lời là 404, số bình luận không đổi', async () => {
    const before = (await getStory('kiem-tam-van-dao', null))!.commentCount
    const id = await vanished()
    await expect(addComment('kiem-tam-van-dao', 'u-kiem-khach', { body: 'trả lời', parentId: id })).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
    vi.restoreAllMocks()
    expect((await getStory('kiem-tam-van-dao', null))!.commentCount).toBe(before)
  })
  it('báo cáo là 404 và kết nối vẫn dùng được sau đó', async () => {
    const id = await vanished()
    await expect(reportComment(id, 'u1', 'spam')).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
    vi.restoreAllMocks()
    // Postgres: a failed statement outside a savepoint would abort the test's transaction and fail this read.
    expect((await getStory('kiem-tam-van-dao', null))!.commentCount).toBeGreaterThan(0)
  })
})
