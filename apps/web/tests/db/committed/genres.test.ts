import { eq, inArray } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { genres, stories } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// Real connections (no rollback): an admin deletes a genre while an author saves a story with it.
const SLUG = 'the-loai-dua'
afterEach(async () => {
  await db().delete(stories).where(eq(stories.slug, 'truyen-dua-the-loai'))
  await db().delete(genres).where(inArray(genres.slug, [SLUG]))
})

it('xóa thể loại cùng lúc truyện mới gắn nó: hoặc 409 có truyện, hoặc truyện bị từ chối 400; không bao giờ mồ côi', async () => {
  const repo = getRepo()
  for (let i = 0; i < 5; i++) {
    await repo.insertGenre({ slug: SLUG, name: 'Thể Loại Đua' })
    const [del, ins] = await Promise.allSettled([
      repo.deleteGenre(SLUG),
      repo.insertStory({ slug: 'truyen-dua-the-loai', title: 'Truyện Đua', type: 'text', status: 'ongoing', translated: false, description: '', summary: '', genres: [SLUG], coverKey: null, ownerId: 'u1', author: { id: 'minh-an', name: 'Minh An' }, now: new Date().toISOString(), moderation: 'pending' }),
    ])
    expect(del.status).toBe('fulfilled')
    const n = (del as PromiseFulfilledResult<number | null>).value
    if (ins.status === 'fulfilled') {
      // The story won: the delete saw it and kept the genre.
      expect(n).toBe(1)
      expect((await repo.findStoryById(ins.value))!.genres.map((g) => g.slug)).toEqual([SLUG])
    } else {
      expect(n).toBe(0)
      expect(ins.reason).toMatchObject({ status: 400, fields: { genres: 'Chọn 1–4 thể loại' } })
    }
    await db().delete(stories).where(eq(stories.slug, 'truyen-dua-the-loai'))
    await db().delete(genres).where(eq(genres.slug, SLUG))
  }
})
