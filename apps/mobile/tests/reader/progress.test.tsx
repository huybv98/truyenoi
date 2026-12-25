import { count, hold, json, on, requests, stored, story } from '../server'
import { act, render, renderHook } from '@testing-library/react-native'
import { useQuery } from '@tanstack/react-query'
import { signOut } from '@/api/auth'
import { qk } from '@/api/queries'
import { SessionProvider } from '@/api/session'
import { useReadProgress } from '@/reader/use-read-progress'
import { appState, settle } from '../lists'
import { PROGRESS, progress, saved } from './screen'

beforeEach(async () => { jest.useFakeTimers(); await stored('minhan'); on(PROGRESS, saved) })
afterEach(() => { jest.useRealTimers() })

async function read(n: number) {
  const hook = await renderHook((props: { n: number }) => useReadProgress('mua-ha', props.n), { wrapper: SessionProvider, initialProps: { n } })
  await settle()
  return { ...hook, report: (offset: number) => act(async () => hook.result.current({ offset })) }
}

it('không báo chỗ nào thì không gửi gì, kể cả khi rời màn', async () => {
  const reader = await read(3)
  await settle(5000)
  await reader.unmount()
  await settle()
  expect(progress()).toEqual([])
})

it('tối đa một PUT mỗi 2 giây: lần đầu gửi ngay, sau đó chỉ gửi chỗ mới nhất', async () => {
  const reader = await read(3)
  await reader.report(0.1)
  await settle()
  expect(progress()).toEqual([[3, 0.1]])
  for (const offset of [0.2, 0.3, 0.4]) { await reader.report(offset); await settle(500) }
  expect(progress()).toEqual([[3, 0.1]])
  await settle(500)
  expect(progress()).toEqual([[3, 0.1], [3, 0.4]])
  await settle(10_000)
  expect(count(PROGRESS)).toBe(2)
})

it('chỗ đọc đi cùng chương của nó, kể cả khi chương đổi trong lúc chờ gửi', async () => {
  const reader = await read(3)
  await reader.report(0.9)
  await settle()
  await reader.report(0.95)
  const old = reader.result.current
  await reader.rerender({ n: 4 })
  // The new chapter alone says nothing about the place in it.
  await settle(2000)
  expect(progress()).toEqual([[3, 0.9], [3, 0.95]])
  // A late call of the function for chapter 3 is still about chapter 3.
  await act(async () => old({ offset: 1 }))
  await settle(2000)
  await reader.report(0.02)
  await settle(2000)
  expect(progress().slice(2)).toEqual([[3, 1], [4, 0.02]])
})

it('gửi nốt khi rời màn và khi app xuống nền', async () => {
  const reader = await read(3)
  await reader.report(0.1)
  await settle()
  await reader.report(0.2)
  await appState('background')
  await settle()
  expect(progress()).toEqual([[3, 0.1], [3, 0.2]])
  await appState('active')
  await reader.report(0.3)
  await reader.unmount()
  await settle()
  expect(progress()).toEqual([[3, 0.1], [3, 0.2], [3, 0.3]])
  await settle(10_000)
  expect(count(PROGRESS)).toBe(3)
})

it('đăng xuất: bỏ chỗ đang chờ, không gửi vào tài khoản của ai', async () => {
  const reader = await read(3)
  await reader.report(0.1)
  await settle()
  await reader.report(0.2)
  await act(async () => { await signOut() })
  await settle(10_000)
  await reader.unmount()
  await settle()
  expect(progress()).toEqual([[3, 0.1]])
})

it('gửi hỏng thì không tự gửi lại; lần sau mang chỗ mới', async () => {
  on(PROGRESS, () => json({}, 500))
  const reader = await read(3)
  await reader.report(0.1)
  await settle(60_000)
  expect(count(PROGRESS)).toBe(1)
  on(PROGRESS, saved)
  await reader.report(0.5)
  await settle()
  expect(progress()).toEqual([[3, 0.1], [3, 0.5]])
})

it('trang truyện và tủ truyện tải lại một lần khi rời trình đọc, sau khi server nhận chỗ đọc; trong lúc đọc thì không', async () => {
  const LIBRARY = 'GET /library'
  on('GET /story', () => json(story(1)))
  on(LIBRARY, () => json([]))
  let report!: ReturnType<typeof useReadProgress>
  const Page = () => {
    useQuery({ queryKey: qk.story('mua-ha'), staleTime: 60_000, queryFn: () => fetch('http://x/story').then(() => 1) })
    useQuery({ queryKey: qk.library, staleTime: 60_000, queryFn: () => fetch('http://x/library').then(() => 1) })
    return null
  }
  const Reader = () => { report = useReadProgress('mua-ha', 3); return null }
  const app = await render(<SessionProvider><Page /><Reader /></SessionProvider>)
  await settle()
  const loads = () => [count('GET /story'), count(LIBRARY)]
  for (const offset of [0.1, 0.2, 0.3]) { await act(async () => report({ offset })); await settle(2000) }
  expect(loads()).toEqual([1, 1])

  await act(async () => report({ offset: 0.4 }))
  await settle(2000)
  await act(async () => report({ offset: 0.5 }))
  const answer = hold(PROGRESS)
  await app.rerender(<SessionProvider><Page /></SessionProvider>)
  await settle()
  expect(progress().at(-1)).toEqual([3, 0.5])
  // Too early: the server would still name the old chapter.
  expect(loads()).toEqual([1, 1])
  await act(async () => answer(saved()))
  await settle()
  expect(loads()).toEqual([2, 2])
  expect(requests.filter(({ route }) => route.includes('/chapters/'))).toEqual([])
})
