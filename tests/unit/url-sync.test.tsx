import { renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useChapterUrlSync } from '@/components/reader/useChapterUrlSync'

afterEach(() => window.history.replaceState(null, '', '/'))

it('đổi URL theo chương nhưng giữ nguyên history.state của Next', () => {
  window.history.replaceState({ __NA: true, tree: [1] }, '', '/truyen/s/chuong/1')
  renderHook(() => useChapterUrlSync('s', 2, true))
  expect(window.location.pathname).toBe('/truyen/s/chuong/2')
  expect(window.history.state).toEqual({ __NA: true, tree: [1] })
})
it('tắt thì không đụng URL', () => {
  window.history.replaceState(null, '', '/truyen/s/chuong/1')
  renderHook(() => useChapterUrlSync('s', 2, false))
  expect(window.location.pathname).toBe('/truyen/s/chuong/1')
})
