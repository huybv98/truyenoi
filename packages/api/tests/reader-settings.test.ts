import { describe, expect, it } from 'vitest'
import { accountWins, editTime, editedAt } from '../src/reader-settings'

const T1 = '2026-12-13T10:00:00.000Z'
const T2 = '2026-12-13T11:00:00.000Z'

describe('cài đặt đọc: bản sửa sau thắng', () => {
  it('giờ sửa của bản trên máy; bản không có giờ hoặc giờ hỏng thì coi như không có', () => {
    expect(editedAt({ fontSize: 18, updatedAt: T1 })).toBe(T1)
    for (const copy of [null, 'x', {}, { updatedAt: 5 }, { updatedAt: 'hôm qua' }]) expect(editedAt(copy)).toBeNull()
  })
  it('bản tài khoản thắng khi mới hơn hoặc cùng giờ, và thắng mọi bản không có giờ', () => {
    expect(accountWins(T2, T1)).toBe(true)
    expect(accountWins(T1, T1)).toBe(true)
    expect(accountWins(T1, T2)).toBe(false)
    expect(accountWins(T1, null)).toBe(true)
    expect(accountWins(null, null)).toBe(true)
    expect(accountWins(null, T1)).toBe(false)
  })
  it('giờ của một lần sửa luôn sau bản tài khoản đang hiện, kể cả khi đồng hồ máy chạy chậm', () => {
    expect(editTime(T1, Date.parse(T2))).toBe(T2)
    expect(editTime(T2, Date.parse(T1))).toBe('2026-12-13T11:00:00.001Z')
    expect(editTime(null, Date.parse(T1))).toBe(T1)
  })
})
