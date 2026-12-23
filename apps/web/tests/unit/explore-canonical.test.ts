import { describe, expect, it } from 'vitest'
import { exploreCanonical } from '@/lib/explore-canonical'

describe('exploreCanonical', () => {
  it('giữ danh sách hợp lệ, bỏ giá trị lạ hoặc rỗng', () => {
    expect(exploreCanonical('hot')).toBe('/kham-pha?list=hot')
    expect(exploreCanonical('xyz')).toBe('/kham-pha')
    expect(exploreCanonical(null)).toBe('/kham-pha')
    expect(exploreCanonical('toString')).toBe('/kham-pha')
  })
})
