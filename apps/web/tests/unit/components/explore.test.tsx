import { describe, expect, it } from 'vitest'
import { activeFilterCount } from '@/components/explore/ActiveChips'

describe('activeFilterCount', () => {
  it('đếm bộ lọc đang bật', () => {
    // sắp xếp là thứ tự, không phải bộ lọc: không tính (đúng bản mẫu)
    expect(activeFilterCount({ type: 'comic', genres: ['a', 'b'], sort: 'views' })).toBe(3)
    expect(activeFilterCount({ type: 'comic', genres: ['a', 'b'], sort: 'updated' })).toBe(3)
  })
  it('trang và từ khóa không tính; khoảng chương tính một', () => {
    expect(activeFilterCount({ q: 'kiem', page: 3, pageSize: 24 })).toBe(0)
    expect(activeFilterCount({ minChapters: 50, maxChapters: 100, author: 'x', translated: true })).toBe(3)
  })
})
