import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backupKey, useDraftBackup, useLeaveWarning, type DraftFields } from '@/components/author/useDraftBackup'

const KEY = backupKey('s')
const base: DraftFields = { n: '1', title: 'Chương', text: 'A\n\nB' }
const stored = () => { const v = localStorage.getItem(KEY); return v === null ? null : JSON.parse(v) }
const hook = (key: string | null = KEY) => renderHook(({ current }) => useDraftBackup(key, current, base), { initialProps: { current: base } })

beforeEach(() => { localStorage.clear(); vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('useDraftBackup', () => {
  it('khóa theo truyện cho chương mới, theo id cho chương có sẵn', () => {
    expect(backupKey('s')).toBe('truyenoi:ban-sao:s:moi')
    expect(backupKey('s', 'c1')).toBe('truyenoi:ban-sao:c1')
  })
  it('gõ thì ghi sau 1 giây, chưa tới 1 giây thì chưa ghi', () => {
    const r = hook()
    r.rerender({ current: { ...base, title: 'Mới' } })
    act(() => { vi.advanceTimersByTime(999) })
    expect(stored()).toBeNull()
    act(() => { vi.advanceTimersByTime(1) })
    expect(stored()).toMatchObject({ n: '1', title: 'Mới', text: 'A\n\nB' })
  })
  it('mở lại có bản khác dữ liệu server: pending, chưa ghi đè khi gõ tiếp', () => {
    localStorage.setItem(KEY, JSON.stringify({ n: '1', title: 'Bản cũ', text: 'X', savedAt: '2026-12-13T05:30:00.000Z' }))
    const r = hook()
    expect(r.result.current.pending?.title).toBe('Bản cũ')
    r.rerender({ current: { ...base, title: 'Gõ tiếp' } })
    act(() => { vi.advanceTimersByTime(2000) })
    expect(stored().title).toBe('Bản cũ')
  })
  it('restore trả bản cũ; discard xóa khóa', () => {
    localStorage.setItem(KEY, JSON.stringify({ n: '1', title: 'Bản cũ', text: 'X', savedAt: '2026-12-13T05:30:00.000Z' }))
    const r = hook()
    let got: DraftFields | undefined
    act(() => { got = r.result.current.restore() })
    expect(got).toEqual({ n: '1', title: 'Bản cũ', text: 'X' })
    expect(r.result.current.pending).toBeNull()
    localStorage.setItem(KEY, JSON.stringify({ n: '1', title: 'Bản cũ', text: 'X', savedAt: '2026-12-13T05:30:00.000Z' }))
    const r2 = hook()
    act(() => { r2.result.current.discard() })
    expect(stored()).toBeNull()
    expect(r2.result.current.pending).toBeNull()
  })
  it('bản trùng dữ liệu server (khác xuống dòng) bị xóa, không pending', () => {
    localStorage.setItem(KEY, JSON.stringify({ n: ' 1', title: 'Chương ', text: 'A\nB', savedAt: '2026-12-13T05:30:00.000Z' }))
    const r = hook()
    expect(r.result.current.pending).toBeNull()
    expect(stored()).toBeNull()
  })
  it('bản hỏng bị xóa, không pending', () => {
    localStorage.setItem(KEY, '{hỏng')
    const r = hook()
    expect(r.result.current.pending).toBeNull()
    expect(stored()).toBeNull()
  })
  it('localStorage ném lỗi: không ném ra ngoài', () => {
    for (const m of ['getItem', 'setItem', 'removeItem'] as const) vi.spyOn(Storage.prototype, m).mockImplementation(() => { throw new Error('QuotaExceeded') })
    const r = hook()
    r.rerender({ current: { ...base, title: 'Mới' } })
    act(() => { vi.advanceTimersByTime(1000) })
    act(() => { r.result.current.clear() })
    expect(r.result.current.pending).toBeNull()
  })
  it('clear xóa khóa và hủy lần ghi đang chờ', () => {
    const r = hook()
    r.rerender({ current: { ...base, title: 'Mới' } })
    act(() => { vi.advanceTimersByTime(1000) })
    expect(stored()).not.toBeNull()
    r.rerender({ current: { ...base, title: 'Mới hơn' } })
    act(() => { r.result.current.clear() })
    act(() => { vi.advanceTimersByTime(2000) })
    expect(stored()).toBeNull()
  })
  it('gỡ form trước khi đủ 1 giây (bấm Hủy) vẫn ghi bản sao lưu', () => {
    const r = hook()
    r.rerender({ current: { ...base, title: 'Vừa gõ' } })
    act(() => { vi.advanceTimersByTime(300) })
    r.unmount()
    expect(stored()?.title).toBe('Vừa gõ')
  })
  it('clear rồi gỡ form: không ghi lại', () => {
    const r = hook()
    r.rerender({ current: { ...base, title: 'Đã lưu' } })
    act(() => { r.result.current.clear() })
    r.unmount()
    expect(stored()).toBeNull()
  })
  it('dirty phản ánh thay đổi so với server', () => {
    const r = hook()
    expect(r.result.current.dirty).toBe(false)
    r.rerender({ current: { ...base, text: 'khác' } })
    expect(r.result.current.dirty).toBe(true)
  })
  it('useLeaveWarning: chỉ chặn beforeunload khi có thay đổi', () => {
    const fire = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented }
    const r = renderHook(({ on }) => useLeaveWarning(on), { initialProps: { on: false } })
    expect(fire()).toBe(false)
    r.rerender({ on: true })
    expect(fire()).toBe(true)
    r.unmount()
    expect(fire()).toBe(false)
  })
  it('key null: không đụng localStorage', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem'), set = vi.spyOn(Storage.prototype, 'setItem')
    const r = hook(null)
    r.rerender({ current: { ...base, title: 'Mới' } })
    act(() => { vi.advanceTimersByTime(2000) })
    expect(get).not.toHaveBeenCalled()
    expect(set).not.toHaveBeenCalled()
    expect(r.result.current.dirty).toBe(false)
  })
})
