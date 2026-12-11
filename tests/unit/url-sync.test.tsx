import { renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useChapterUrlSync } from '@/components/reader/useChapterUrlSync'

afterEach(() => window.history.replaceState(null, '', '/'))

// jsdom has no Next patch, so only the URL is observable here; Next copies its own state when given null.
it('đổi URL theo chương', () => {
  window.history.replaceState(null, '', '/truyen/s/chuong/1')
  renderHook(() => useChapterUrlSync('s', 2, true))
  expect(window.location.pathname).toBe('/truyen/s/chuong/2')
})
it('tắt thì không đụng URL', () => {
  window.history.replaceState(null, '', '/truyen/s/chuong/1')
  renderHook(() => useChapterUrlSync('s', 2, false))
  expect(window.location.pathname).toBe('/truyen/s/chuong/1')
})
