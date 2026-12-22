import type { StoryQuery } from '@/lib/api/types'
import { parseStoryQuery, toSearchParams } from '@/lib/story-query'

const sp = (s: string) => new URLSearchParams(s)

it('lenient bỏ giá trị rác', () => { expect(parseStoryQuery(sp('page=-1&pageSize=1000&sort=abc'), 'lenient')).toEqual({}) })
it('strict báo lỗi theo trường', () => {
  expect(() => parseStoryQuery(sp('sort=abc'), 'strict')).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR' }))
  try { parseStoryQuery(sp('sort=abc&page=0'), 'strict') } catch (e) { expect(Object.keys((e as { fields: object }).fields)).toEqual(['sort', 'page']) }
})
it('min > max bị bỏ ở lenient', () => { expect(parseStoryQuery(sp('minChapters=500&maxChapters=50'), 'lenient')).toEqual({}) })
it('lenient giữ trường hợp lệ, bỏ trường sai', () => { expect(parseStoryQuery(sp('sort=abc&type=comic'), 'lenient')).toEqual({ type: 'comic' }) })
it('genres tách bằng dấu phẩy, boolean nhận 1/true', () => {
  expect(parseStoryQuery(sp('genres=a,b&translated=1&editorPick=true'), 'strict')).toEqual({ genres: ['a', 'b'], translated: true, editorPick: true })
})
it('round-trip', () => { const q: StoryQuery = { type: 'comic', genres: ['tien-hiep'], sort: 'views' }; expect(parseStoryQuery(toSearchParams(q), 'strict')).toEqual(q) })
it('toSearchParams bỏ giá trị mặc định', () => { expect(toSearchParams({ sort: 'updated', page: 1, pageSize: 20 }).toString()).toBe('') })
it('bỏ hết thể loại (mảng rỗng) không sinh genres= mà API strict từ chối', () => {
  const q: StoryQuery = { type: 'comic', genres: [] }
  expect(toSearchParams(q).toString()).toBe('type=comic')
  expect(() => parseStoryQuery(toSearchParams(q), 'strict')).not.toThrow()
})
