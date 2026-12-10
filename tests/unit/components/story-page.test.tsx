import { describe, expect, it } from 'vitest'
import { pageList } from '@/components/story-page/Pager'
import { primaryAction } from '@/components/story-page/StoryActionBar'
import type { StoryDetail } from '@/lib/api/types'

const viewer: NonNullable<StoryDetail['viewer']> = { following: false, readChapter: null, listenChapter: null, listenPositionSec: null }
function s(o: { type?: 'text' | 'comic'; hasAudio?: boolean; viewer?: Partial<typeof viewer> | null } = {}): StoryDetail {
  return { slug: 'kt', type: o.type ?? 'text', hasAudio: o.hasAudio ?? true, viewer: o.viewer === null ? null : { ...viewer, ...o.viewer } } as StoryDetail
}

describe('primaryAction', () => {
  it('nhãn nút chính', () => {
    expect(primaryAction('read', s({ viewer: null })).label).toBe('Đọc từ đầu')
    expect(primaryAction('read', s({ viewer: { readChapter: 312 } })).label).toBe('Đọc tiếp chương 312')
    expect(primaryAction('listen', s({ viewer: { listenChapter: 305 } })).label).toBe('Nghe tiếp chương 305')
    expect(primaryAction('listen', s({ type: 'comic' })).label).toBe('Đọc từ đầu')
  })
  it('đường dẫn đọc và nghe', () => {
    expect(primaryAction('read', s({ viewer: { readChapter: 312 } })).href).toBe('/truyen/kt/chuong/312')
    expect(primaryAction('listen', s()).href).toBe('/truyen/kt/nghe/1')
  })
  it('truyện không có audio luôn là Đọc', () => {
    expect(primaryAction('listen', s({ hasAudio: false })).label).toBe('Đọc từ đầu')
  })
})

describe('pageList', () => {
  it('1 2 3 … n quanh trang hiện tại', () => {
    expect(pageList(1, 10)).toEqual([1, 2, 'gap', 10])
    expect(pageList(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10])
    expect(pageList(2, 3)).toEqual([1, 2, 3])
  })
})
