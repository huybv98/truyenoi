import { describe, expect, it } from 'vitest'
import { bytesToGbInput, gbInputToBytes, usageLevel } from '@/lib/admin'

describe('admin helpers', () => {
  it('cảnh báo từ 90%', () => { expect(usageLevel(89, 100)).toBe('ok'); expect(usageLevel(90, 100)).toBe('warn') })
  it('giới hạn 0 không chia cho 0', () => { expect(usageLevel(0, 0)).toBe('ok'); expect(usageLevel(1, 0)).toBe('warn') })
  it('GB sang byte, rỗng là null (mặc định)', () => {
    expect(gbInputToBytes('2')).toBe(2 * 1024 ** 3)
    expect(gbInputToBytes('0,5')).toBe(Math.round(0.5 * 1024 ** 3))
    expect(gbInputToBytes('  ')).toBeNull()
    expect(gbInputToBytes('abc')).toBe('invalid')
    expect(gbInputToBytes('-1')).toBe('invalid')
  })
  it('byte sang ô nhập GB', () => { expect(bytesToGbInput(null)).toBe(''); expect(bytesToGbInput(1024 ** 3)).toBe('1') })
})
