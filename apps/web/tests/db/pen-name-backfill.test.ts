import { readdirSync, readFileSync } from 'node:fs'
import { eq, sql } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { authorApplications, user } from '@/server/db/schema'

const file = readdirSync('drizzle').find((f) => f.endsWith('_pen_name_backfill.sql'))
const backfill = () => db().execute(sql.raw(readFileSync(`drizzle/${file}`, 'utf8')))
const at = (day: number) => new Date(Date.UTC(2026, 11, day))
const apply = (id: string, userId: string, penName: string, status: 'pending' | 'approved' | 'rejected', day: number) =>
  db().insert(authorApplications).values({ id, userId, penName, intro: 'Giới thiệu dài', status, createdAt: at(day), decidedAt: status === 'pending' ? null : at(day) })
const saved = async (id: string) => (await db().select({ name: user.authorName }).from(user).where(eq(user.id, id)))[0].name

it('migration chép bút danh của đơn được duyệt gần nhất, bỏ khoảng trắng thừa; chạy lại không đổi gì', async () => {
  await apply('bf1', 'u-kiem-khach', 'Bút Cũ', 'approved', 1)
  await apply('bf2', 'u-kiem-khach', ' Nhóm  Mây Trắng', 'approved', 3)
  await apply('bf3', 'u-kiem-khach', 'Bị Từ Chối', 'rejected', 5)
  await backfill()
  expect(await saved('u-kiem-khach')).toBe('Nhóm Mây Trắng')
  await backfill()
  expect(await saved('u-kiem-khach')).toBe('Nhóm Mây Trắng')
})
it('migration giữ bút danh đã đặt; đơn chưa duyệt thì không chép', async () => {
  await db().update(user).set({ authorName: 'Đã Đặt' }).where(eq(user.id, 'u-kiem-khach'))
  await apply('bf1', 'u-kiem-khach', 'Trong Đơn', 'approved', 1)
  await backfill()
  expect(await saved('u-kiem-khach')).toBe('Đã Đặt')
  // The seeded application of this account is still pending.
  expect(await saved('u-bao-ngoc')).toBeNull()
})
