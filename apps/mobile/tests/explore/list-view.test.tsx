import { act, renderHook } from '@testing-library/react-native'
import { kv } from '@/api/storage'

it('mở lại app: lưới hay danh sách như lần trước đã chọn', async () => {
  kv.set('truyen-list-view', 'grid')
  // Only now: the module reads the phone when it loads, as at the start of the app.
  const { useListView } = jest.requireActual<typeof import('@/explore/list-view')>('@/explore/list-view')
  const { result } = await renderHook(() => useListView())
  expect(result.current[0]).toBe('grid')
  await act(async () => result.current[1]('list'))
  expect(result.current[0]).toBe('list')
  expect(kv.get('truyen-list-view')).toBe('list')
})
