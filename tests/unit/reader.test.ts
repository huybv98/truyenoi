import { describe, expect, it } from 'vitest'
import { clampFontSize, DEFAULT_TEXT_SETTINGS, parseSettings } from '@/components/reader/readerSettings'
import { isDoubleTap } from '@/components/reader/useDoubleTap'

describe('reader', () => {
  it('chạm 2 lần', () => { expect(isDoubleTap(1000, 1300)).toBe(true); expect(isDoubleTap(1000, 1400)).toBe(false) })
  it('cỡ chữ 14–28', () => { expect(clampFontSize(10)).toBe(14); expect(clampFontSize(40)).toBe(28) })
  it('cài đặt hỏng thì về mặc định', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_TEXT_SETTINGS)
    expect(parseSettings('{bad')).toEqual(DEFAULT_TEXT_SETTINGS)
    expect(parseSettings('{"fontSize":99,"bg":"nope","width":"full","lineHeight":3}')).toEqual({ ...DEFAULT_TEXT_SETTINGS, fontSize: 28, width: 'full' })
  })
})
