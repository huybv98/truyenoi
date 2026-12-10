import { mockDb } from '@/server/mock/data'

it('dữ liệu giả', () => {
  expect(mockDb.stories).toHaveLength(72)
  expect(new Set(mockDb.stories.map(s => s.slug)).size).toBe(72)
  expect(mockDb.stories.find(s => s.slug === 'kiem-tam-van-dao')?.chapterCount).toBe(500)
  expect(mockDb.genres).toHaveLength(13)
  expect(mockDb.stories.filter(s => s.ownerId === 'u1').map(s => s.id).sort()).toEqual(['hai-tac-id', 'kiem-tam-id'])
  expect(mockDb.followed.size).toBe(4)
})
