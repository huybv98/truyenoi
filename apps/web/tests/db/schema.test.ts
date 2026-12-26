import { eq, sql } from 'drizzle-orm'
import { baseDb, db } from '@/server/db/client'
import { genres, notifications } from '@/server/db/schema'
import { mockDb } from '@/server/mock/data'

it('thể loại có sẵn sau migration, đúng thứ tự', async () => {
  const rows = await db().select().from(genres).orderBy(genres.position)
  expect(rows.map((g) => g.slug)).toEqual(mockDb.genres.map((g) => g.slug))
})
it('có pg_trgm', async () => {
  expect((await db().execute(sql`select 1 from pg_extension where extname = 'pg_trgm'`)).rows).toHaveLength(1)
})
it('khóa trang và khóa audio có index cho kiểm tham chiếu của dọn tệp', async () => {
  const { rows } = await db().execute<{ tablename: string }>(sql`select tablename from pg_indexes
    where tablename in ('chapter_pages', 'chapter_audio') and indexdef like '%USING btree (key)'`)
  expect(rows.map((r) => r.tablename).sort()).toEqual(['chapter_audio', 'chapter_pages'])
})
it('lượt thích bình luận có index theo người dùng, để xóa tài khoản không đọc cả bảng', async () => {
  const { rows } = await db().execute(sql`select 1 from pg_indexes where tablename = 'comment_likes' and indexdef like '%USING btree (user_id)'`)
  expect(rows).toHaveLength(1)
})
it('thông báo mới mặc định chờ gửi push', async () => {
  await db().insert(notifications).values({ id: 'n-moi', userId: 'u1', kind: 'system', text: 'x', href: '/' })
  expect((await db().select({ pushed: notifications.pushed }).from(notifications).where(eq(notifications.id, 'n-moi')))[0].pushed).toBe(false)
})
it('test ghi dữ liệu', async () => {
  await db().insert(genres).values({ slug: 'tam', name: 'Tạm', position: 99 })
})
it('test sau không thấy dữ liệu của test trước', async () => {
  expect(await db().select().from(genres).where(eq(genres.slug, 'tam'))).toHaveLength(0)
})
it('baseDb bỏ qua transaction của test, nên Better Auth tạo trong test không giữ một transaction đã rollback', () => {
  expect(db()).not.toBe(baseDb())
  expect(baseDb()).toBe(baseDb())
})
