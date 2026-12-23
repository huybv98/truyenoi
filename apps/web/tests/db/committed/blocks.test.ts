import { inArray } from 'drizzle-orm'
import { db } from '@/server/db/client'
import { user } from '@/server/db/schema'
import { getRepo } from '@/server/repo'

// Runs on real pool connections (no per-test rollback). Every account is this file's own; deleting them drops their blocks.
const ME = 'khoa-toi'
const people = Array.from({ length: 505 }, (_, i) => `khoa-${i}`)
const now = () => new Date().toISOString()
const block = (by: string, id: string) => getRepo().setBlocked(by, id, true, now())

beforeEach(async () => { await db().insert(user).values([ME, ...people].map((id) => ({ id, name: id, email: `${id}@example.com` }))) })
afterEach(async () => { await db().delete(user).where(inArray(user.id, [ME, ...people])) })

it('nhiều yêu cầu cùng lúc khi còn một chỗ: chỉ một vào được', async () => {
  // All at once, so the pool's connections are open before the race; a cold one would arrive too late to race.
  await Promise.all(people.slice(0, 499).map((id) => block(ME, id)))
  const r = await Promise.allSettled(people.slice(499).map((id) => block(ME, id)))
  expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
  expect(r.find((x) => x.status === 'rejected')).toMatchObject({ reason: { status: 409, code: 'CONFLICT' } })
  expect(await getRepo().listBlocked(ME)).toHaveLength(500)
}, 30_000)

it('chặn cùng một người hai lần cùng lúc: không lỗi, một dòng', async () => {
  await Promise.all(Array.from({ length: 5 }, () => block(ME, people[0])))
  expect(await getRepo().listBlocked(ME)).toHaveLength(1)
})

it('hai người chặn lẫn nhau cùng lúc không khóa chéo', async () => {
  for (let i = 0; i < 20; i++) {
    await Promise.all([block(ME, people[0]), block(people[0], ME)])
    await Promise.all([getRepo().setBlocked(ME, people[0], false, now()), getRepo().setBlocked(people[0], ME, false, now())])
  }
  expect(await getRepo().listBlocked(ME)).toEqual([])
})

it('xóa tài khoản: dòng chặn mất theo cả hai chiều', async () => {
  await block(ME, people[0])
  await block(people[0], people[1])
  await db().delete(user).where(inArray(user.id, [people[0]]))
  expect(await getRepo().listBlocked(ME)).toEqual([])
  expect(await getRepo().isBlocked(people[1], people[0])).toBe(false)
})
