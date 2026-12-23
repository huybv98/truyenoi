// @vitest-environment node
import type { Me, Role } from '@truyenoi/api/types'
import { resetMockState } from '@/server/mock/repo'
import * as admin from '@/server/services/admin'
import { restoreTakenDown } from '@/server/services/admin-stories'
import { approveApplication, listAuthorApplications } from '@/server/services/applications'
import { createChapter, createStory, publishChapter } from '@/server/services/author'
import { reportChapter } from '@/server/services/chapter-reports'
import { removeClaimedStory, submitClaim } from '@/server/services/claims'
import { addComment } from '@/server/services/comments'
import { publishDue } from '@/server/services/shared'

const { deliverSoon } = vi.hoisted(() => ({ deliverSoon: vi.fn() }))
vi.mock('@/server/services/push', () => ({ deliverSoon }))
vi.mock('@/server/session', () => ({ getViewer: async () => null }))

const viewerOf = (id: string, role: Role): Me => ({ id, name: 'x', email: 'x@x', avatarUrl: null, role, showAdult: false, readerSettings: null })
const OWNER = viewerOf('u1', 'author')
const ADMIN = viewerOf('u-thu-ha', 'admin')
const READER = viewerOf('u-kiem-khach', 'reader')
const SLUG = 'kiem-tam-van-dao'

const newStory = () => createStory(OWNER, { title: 'Truyện Chờ', type: 'text', translated: false, genres: ['kiem-hiep'], status: 'ongoing', description: '', coverKey: null })
const newClaim = async () => (await submitClaim(SLUG, READER, { name: 'Bản', email: 'ban@example.com', description: 'Tôi là tác giả gốc của truyện này.', evidenceUrl: '', confirm: true })).id

// Runs first: later tests rely on this minute's publishDue being used up, since its own call would blur their counts.
it('publishDue báo gửi cả khi không có chương nào tới giờ, tối đa mỗi phút một lần', async () => {
  await publishDue()
  await publishDue()
  expect(deliverSoon).toHaveBeenCalledOnce()
})

describe('sau publishDue của phút này', () => {
  beforeEach(async () => { resetMockState(); await publishDue() })

  // prepare returns the action; `again` is the status a second run is refused with, null when it is not refused.
  const CASES: [string, number | null, () => Promise<() => Promise<unknown>>][] = [
    ['đăng chương', null, async () => { const c = await createChapter('kiem-tam-id', OWNER, { n: 601, title: 'x', paragraphs: ['a'] }); return () => publishChapter(c.id, OWNER) }],
    ['trả lời bình luận', null, async () => { const c = await addComment(SLUG, 'u1', { body: 'Chào mọi người' }); return () => addComment(SLUG, 'u-kiem-khach', { body: 'Chào bạn', parentId: c.id }) }],
    ['duyệt truyện', 409, async () => { const s = await newStory(); return () => admin.approveStory(s.id, ADMIN) }],
    ['từ chối truyện', 409, async () => { const s = await newStory(); return () => admin.rejectStory(s.id, 'Sai', ADMIN) }],
    ['duyệt đơn tác giả', 409, async () => { const a = (await listAuthorApplications()).items[0]; return () => approveApplication(a.id, ADMIN) }],
    ['báo lỗi chương', 409, async () => () => reportChapter(SLUG, 1, READER, { reason: 'typo' })],
    ['gỡ truyện', 409, async () => { const id = await newClaim(); return () => removeClaimedStory(id, ADMIN) }],
    ['khôi phục truyện', 409, async () => { await removeClaimedStory(await newClaim(), ADMIN); return () => restoreTakenDown('kiem-tam-id', ADMIN) }],
  ]
  it.each(CASES)('%s: báo gửi một lần khi thành công, không báo khi bị từ chối', async (_name, again, prepare) => {
    const act = await prepare()
    deliverSoon.mockClear()
    await act()
    expect(deliverSoon).toHaveBeenCalledOnce()
    if (again === null) return
    await expect(act()).rejects.toMatchObject({ status: again })
    expect(deliverSoon).toHaveBeenCalledOnce()
  })
  it('bình luận gốc không tạo thông báo nên không báo gửi', async () => {
    deliverSoon.mockClear()
    await addComment(SLUG, 'u1', { body: 'Chào mọi người' })
    expect(deliverSoon).not.toHaveBeenCalled()
  })
})
