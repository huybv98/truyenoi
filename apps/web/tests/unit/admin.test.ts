import { describe, expect, it } from 'vitest'
import { blockedKinds, bytesToGbInput, formatGb, gbInputToBytes, quotaChange, usageLevel } from '@/lib/admin'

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
  it('chỉ nhận số thập phân thường, 0 đến 1024 GB', () => {
    for (const bad of ['0x10', '1e3', '-1', '1025', '1,2,3', ' . ', '1.']) expect(gbInputToBytes(bad)).toBe('invalid')
    expect(gbInputToBytes('1024')).toBe(1024 * 1024 ** 3); expect(gbInputToBytes('0')).toBe(0); expect(gbInputToBytes('1.5')).toBe(1.5 * 1024 ** 3)
  })
  it('vòng GB và byte với giá trị tròn', () => { for (const gb of [1, 2, 0.5, 10]) expect(gbInputToBytes(bytesToGbInput(gb * 1024 ** 3))).toBe(gb * 1024 ** 3) })
  it('trường không đổi thì không gửi, giá trị lẻ không bị làm tròn ngầm', () => {
    const odd = 1.234 * 1024 ** 3
    expect(quotaChange(bytesToGbInput(odd), bytesToGbInput(odd))).toBeUndefined()
    expect(quotaChange(bytesToGbInput(1000), bytesToGbInput(1000))).toBeUndefined()
    expect(quotaChange('2', '')).toBeNull(); expect(quotaChange('', '0')).toBe(0); expect(quotaChange('', 'abc')).toBe('invalid')
  })
  it('một đơn vị GB nhị phân', () => { expect(formatGb(10 * 1024 ** 3)).toBe('10 GB'); expect(formatGb(0.5 * 1024 ** 3)).toBe('0,5 GB') })
  // Spec 6.6: block from 90% of the plan limit on R2 or Worker requests.
  it('chặn từ 90%', () => {
    const GiB = 1024 ** 3
    expect(blockedKinds(9 * GiB, 10 * GiB, 0, 100_000)).toEqual(['cover', 'page', 'audio', 'banner', 'avatar'])
    expect(blockedKinds(8.9 * GiB, 10 * GiB, 0, 100_000)).toEqual([])
    expect(blockedKinds(0, 10 * GiB, 90_000, 100_000)).toEqual(['cover', 'page', 'audio', 'banner', 'avatar'])
  })
})
