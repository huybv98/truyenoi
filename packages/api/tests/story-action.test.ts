import { chapterHref, currentChapter, isListen, primaryAction } from '../src/story-action'
import type { StoryDetail } from '../src/types'

const viewer: NonNullable<StoryDetail['viewer']> = { following: false, readChapter: null, listenChapter: null, listenPositionSec: null, readOffset: null, readPage: null, review: null, canReview: false, isOwner: false }
function s(o: { type?: 'text' | 'comic'; hasAudio?: boolean; firstAudioN?: number | null; viewer?: Partial<typeof viewer> | null } = {}): StoryDetail {
  return { slug: 'kt', type: o.type ?? 'text', hasAudio: o.hasAudio ?? true, firstAudioN: o.firstAudioN ?? 1, viewer: o.viewer === null ? null : { ...viewer, ...o.viewer } } as StoryDetail
}

describe('primaryAction', () => {
  it('nhãn nút chính', () => {
    expect(primaryAction('read', s({ viewer: null })).label).toBe('Đọc từ đầu')
    expect(primaryAction('read', s({ viewer: { readChapter: 312 } })).label).toBe('Đọc tiếp chương 312')
    expect(primaryAction('listen', s({ viewer: { listenChapter: 305 } })).label).toBe('Nghe tiếp chương 305')
    expect(primaryAction('listen', s({ type: 'comic' })).label).toBe('Đọc từ đầu')
  })
  it('đường dẫn đọc và nghe', () => {
    expect(primaryAction('read', s({ viewer: { readChapter: 312 } })).href).toBe('/truyen/kt/chuong/312?tiep=1')
    expect(primaryAction('read', s({ viewer: null })).href).toBe('/truyen/kt/chuong/1')
    expect(primaryAction('listen', s()).href).toBe('/truyen/kt/nghe/1')
  })
  it('nghe từ đầu mở chương có audio đầu tiên', () => {
    // Chapter 1 without narration made "Nghe từ đầu" a 404.
    expect(primaryAction('listen', s({ firstAudioN: 4 }))).toEqual({ label: 'Nghe từ đầu', href: '/truyen/kt/nghe/4' })
    expect(primaryAction('listen', s({ firstAudioN: 4, viewer: { listenChapter: 9 } })).href).toBe('/truyen/kt/nghe/9')
    expect(primaryAction('read', s({ firstAudioN: 4 })).href).toBe('/truyen/kt/chuong/1')
  })
  it('truyện không có audio luôn là Đọc', () => {
    expect(primaryAction('listen', s({ hasAudio: false })).label).toBe('Đọc từ đầu')
  })
  it('primaryAction dùng chương của khách khi chưa đăng nhập', () => {
    expect(primaryAction('read', s({ viewer: null }), 7)).toEqual({ label: 'Đọc tiếp chương 7', href: '/truyen/kt/chuong/7?tiep=1' })
    expect(primaryAction('listen', s({ viewer: null }), 7).label).toBe('Nghe từ đầu')
    expect(primaryAction('read', s({ viewer: { readChapter: 3 } }), 7).label).toBe('Đọc tiếp chương 3')
  })
})

describe('isListen', () => {
  it('chế độ nghe lấy từ props, không đọc href', () => {
    expect(isListen('listen', s())).toBe(true)
    expect(isListen('read', s())).toBe(false)
    expect(isListen('listen', s({ type: 'comic' }))).toBe(false)
  })
})

it('currentChapter: chương đang nghe khi nghe, còn lại là chương đang đọc', () => {
  const both = { readChapter: 3, listenChapter: 9 }
  expect(currentChapter('listen', s({ viewer: both }))).toBe(9)
  expect(currentChapter('read', s({ viewer: both }))).toBe(3)
  expect(currentChapter('listen', s({ type: 'comic', viewer: both }))).toBe(3)
  expect(currentChapter('read', s())).toBeNull()
  expect(currentChapter('read', s({ viewer: null }), 7)).toBe(7)
  expect(currentChapter('listen', s({ viewer: null }), 7)).toBeNull()
})

it('chapterHref: đang nghe thì mở trang nghe, chương chưa có audio thì mở trang đọc', () => {
  expect(chapterHref('listen', 'kt', { n: 1, hasAudio: true })).toBe('/truyen/kt/nghe/1')
  expect(chapterHref('listen', 'kt', { n: 2, hasAudio: false })).toBe('/truyen/kt/chuong/2')
  expect(chapterHref('read', 'kt', { n: 1, hasAudio: true })).toBe('/truyen/kt/chuong/1')
})
