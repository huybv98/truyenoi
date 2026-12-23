import { describe, expect, it } from 'vitest'
import { clampFontSize, DEFAULT_COMIC_SETTINGS, DEFAULT_TEXT_SETTINGS, parseComicSettings, parseSettings, toComicSettings, toTextSettings } from '@truyenoi/api/reader-settings'
import { isDoubleTap } from '@/components/reader/useDoubleTap'
import { shouldPrefetch } from '@/components/reader/useNextPrefetch'

describe('reader', () => {
  it('chạm 2 lần', () => { expect(isDoubleTap(1000, 1300)).toBe(true); expect(isDoubleTap(1000, 1400)).toBe(false) })
  it('cỡ chữ 14–28', () => { expect(clampFontSize(10)).toBe(14); expect(clampFontSize(40)).toBe(28) })
  it('cài đặt hỏng thì về mặc định', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_TEXT_SETTINGS)
    expect(parseSettings('{bad')).toEqual(DEFAULT_TEXT_SETTINGS)
    expect(parseSettings('{"fontSize":99,"bg":"nope","width":"full","lineHeight":3}')).toEqual({ ...DEFAULT_TEXT_SETTINGS, fontSize: 28, width: 'full' })
  })
})

describe('toTextSettings / toComicSettings', () => {
  // The same checks run on localStorage, API responses and request bodies, which arrive already parsed.
  it('nhận object, trường lạ về mặc định', () => {
    expect(toTextSettings({ fontSize: 99, bg: 'nope', font: 'sans', updatedAt: 'x' })).toEqual({ ...DEFAULT_TEXT_SETTINGS, fontSize: 28, font: 'sans' })
    expect(toTextSettings(null)).toEqual(DEFAULT_TEXT_SETTINGS)
    expect(toComicSettings('x')).toEqual(DEFAULT_COMIC_SETTINGS)
    expect(toComicSettings({ mode: 'page', gap: 1 })).toEqual({ ...DEFAULT_COMIC_SETTINGS, mode: 'page' })
  })
})

describe('parseComicSettings', () => {
  it('defaults on null or bad JSON', () => {
    expect(parseComicSettings(null)).toEqual(DEFAULT_COMIC_SETTINGS)
    expect(parseComicSettings('{bad')).toEqual(DEFAULT_COMIC_SETTINGS)
  })
  it('falls back per field', () => {
    expect(parseComicSettings('{"gap":"x","quality":"save","bg":"pink","width":"lg"}')).toEqual({ gap: false, quality: 'save', bg: 'black', width: 'lg', mode: 'scroll', direction: 'ltr' })
  })
  it('kiểu đọc và hướng đọc', () => {
    expect(DEFAULT_COMIC_SETTINGS).toMatchObject({ mode: 'scroll', direction: 'ltr' })
    expect(parseComicSettings('{"mode":"page","direction":"rtl"}')).toMatchObject({ mode: 'page', direction: 'rtl' })
    expect(parseComicSettings('{"mode":"x","direction":1}')).toMatchObject({ mode: 'scroll', direction: 'ltr' })
  })
})

describe('shouldPrefetch', () => {
  it('once per chapter, never on save, never without next', () => {
    const done = new Set<number>()
    expect(shouldPrefetch(done, 1, 2, 'auto')).toBe(true)
    done.add(1)
    expect(shouldPrefetch(done, 1, 2, 'auto')).toBe(false)
    expect(shouldPrefetch(done, 2, 3, 'save')).toBe(false)
    expect(shouldPrefetch(done, 2, null, 'auto')).toBe(false)
  })
})

describe('prefetchOnce', () => {
  const comic = { kind: 'comic', pages: [1, 2, 3, 4].map((i) => ({ url: `/p${i}.svg`, width: 1, height: 1 })) } as unknown as import('@truyenoi/api/types').Chapter
  it('retries after a failed load, then stops', async () => {
    const { prefetchOnce } = await import('@/components/reader/useNextPrefetch')
    const done = new Set<number>()
    expect(await prefetchOnce(done, 1, 2, 'auto', () => Promise.reject(new Error('x')))).toBeNull()
    expect(done.has(1)).toBe(false)
    expect(await prefetchOnce(done, 1, 2, 'auto', () => Promise.resolve(comic))).toEqual(['/p1.svg', '/p2.svg', '/p3.svg'])
    expect(await prefetchOnce(done, 1, 2, 'auto', () => Promise.resolve(comic))).toBeNull()
  })
})
