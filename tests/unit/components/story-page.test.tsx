import { render, renderHook, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { FollowButton } from '@/components/story-page/FollowButton'
import { afterEach, describe, expect, it } from 'vitest'
import { useGuestRead } from '@/components/story-page/use-guest-read'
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

describe('FollowButton', () => {
  it('khách: HTML tĩnh là form GET sang đăng nhập, chạy được khi chưa hydrate', () => {
    const html = renderToString(<FollowButton loggedIn={false} loginNext="/truyen/kt?tab=chapters" onToggle={() => {}} following={false} label="Theo dõi">x</FollowButton>)
    expect(html).toContain('method="GET"')
    expect(html).toContain('action="/dang-nhap"')
    expect(html).toContain('name="next"')
    expect(html).toContain('value="/truyen/kt?tab=chapters"')
    expect(html).toContain('type="submit"')
  })
  it('đã đăng nhập: nút thường, không có form', () => {
    expect(renderToString(<FollowButton loggedIn loginNext="/" onToggle={() => {}} following={false}>x</FollowButton>)).not.toContain('<form')
  })
  it('đã đăng nhập: nút bị khóa trước khi hydrate, khách thì không khóa', () => {
    expect(renderToString(<FollowButton loggedIn loginNext="/" onToggle={() => {}} following={false} label="Theo dõi">x</FollowButton>)).toContain('disabled=""')
    expect(renderToString(<FollowButton loggedIn={false} loginNext="/" onToggle={() => {}} following={false} label="Theo dõi">x</FollowButton>)).not.toContain('disabled=""')
  })
  it('đã đăng nhập: nút mở khóa sau khi mount', () => {
    render(<FollowButton loggedIn loginNext="/" onToggle={() => {}} following={false} label="Theo dõi">x</FollowButton>)
    expect(screen.getByRole('button', { name: 'Theo dõi' })).toBeEnabled()
  })
})

describe('khách đọc tiếp từ vị trí lưu trên máy', () => {
  afterEach(() => localStorage.clear())
  it('primaryAction dùng chương của khách khi chưa đăng nhập', () => {
    expect(primaryAction('read', s({ viewer: null }), 7)).toEqual({ label: 'Đọc tiếp chương 7', href: '/truyen/kt/chuong/7' })
    expect(primaryAction('listen', s({ viewer: null }), 7).label).toBe('Nghe từ đầu')
    expect(primaryAction('read', s({ viewer: { readChapter: 3 } }), 7).label).toBe('Đọc tiếp chương 3')
  })
  it.each([['7', 7], ['1', 1], ['10', 10], ['0', null], ['11', null], ['-2', null], ['1.5', null], ['abc', null], ['', null]])('đọc "%s" -> %s', (raw, want) => {
    localStorage.setItem('truyen-progress-kt', raw)
    expect(renderHook(() => useGuestRead('kt', true, 10)).result.current).toBe(want)
  })
  it('không có giá trị hoặc đã đăng nhập thì null', () => {
    expect(renderHook(() => useGuestRead('kt', true, 10)).result.current).toBeNull()
    localStorage.setItem('truyen-progress-kt', '7')
    expect(renderHook(() => useGuestRead('kt', false, 10)).result.current).toBeNull()
  })
})
