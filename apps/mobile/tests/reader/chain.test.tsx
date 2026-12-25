import { hold, json, on, stored } from '../server'
import { act, render, renderHook } from '@testing-library/react-native'
import { SessionProvider } from '@/api/session'
import { useChain } from '@/reader/use-chain'
import { settle } from '../lists'
import { GET, TOTAL, publish, reads, refused, text } from './screen'

beforeEach(async () => { jest.useFakeTimers(); await stored('minhan') })
afterEach(() => { jest.useRealTimers() })

async function read(firstN: number) {
  const hook = await renderHook(({ n }: { n: number }) => useChain('mua-ha', n), { wrapper: SessionProvider, initialProps: { n: firstN } })
  await settle()
  return {
    ...hook,
    status: () => hook.result.current.status,
    chapters: () => hook.result.current.chapters.map((chapter) => chapter.n),
    next: async () => { await act(async () => hook.result.current.loadNext()); await settle() },
  }
}

it('nối từng chương theo nextN của server, mỗi chương một lần gọi, tới chương cuối thì hết', async () => {
  // Chapter 6 was taken down: the numbers have a gap.
  publish(text(5, { nextN: 7 }), text(7), text(8))
  const chain = await read(5)
  expect([chain.status(), chain.chapters()]).toEqual(['more', [5]])
  await chain.next()
  await chain.next()
  expect([chain.status(), chain.chapters()]).toEqual(['end', [5, 7, 8]])
  await chain.next()
  expect(reads()).toEqual([5, 7, 8])
})

it('gọi loadNext nhiều lần trong lúc chờ chỉ tải một chương', async () => {
  publish(text(1), text(3))
  const answer = hold(GET(2))
  const chain = await read(1)
  await act(async () => { chain.result.current.loadNext(); chain.result.current.loadNext() })
  await chain.next()
  expect([chain.status(), chain.chapters()]).toEqual(['loading', [1]])
  await act(async () => answer(json(text(2))))
  await settle()
  expect([chain.status(), chain.chapters()]).toEqual(['more', [1, 2]])
  expect(reads()).toEqual([1, 2])
})

it('chương lỗi không tự gọi lại; loadNext gọi lại đúng chương đó, chương đã tải còn nguyên', async () => {
  publish(text(1))
  on(GET(2), refused(500))
  const chain = await read(1)
  await chain.next()
  await settle(60_000)
  expect([chain.status(), chain.chapters()]).toEqual(['failed', [1]])
  expect(reads()).toEqual([1, 2])
  publish(text(2))
  await chain.next()
  expect([chain.status(), chain.chapters()]).toEqual(['more', [1, 2]])
  expect(reads()).toEqual([1, 2, 2])
})

it.each([[404, 'missing', 'end'], [429, 'too-fast', 'too-fast'], [500, 'failed', 'failed']])('mã %i: ở chương đầu là %s, giữa chuỗi là %s', async (status, first, later) => {
  on(GET(1), refused(status))
  const chain = await read(1)
  expect([chain.status(), chain.chapters()]).toEqual([first, []])
  await chain.unmount()

  publish(text(3))
  on(GET(4), refused(status))
  const other = await read(3)
  await other.next()
  expect([other.status(), other.chapters()]).toEqual([later, [3]])
})

it('đổi chương đầu thì bắt đầu chuỗi mới; chương đã tải trong lần đọc này không tải lại, dù đã lâu', async () => {
  publish(text(1), text(2), text(TOTAL))
  const chain = await read(1)
  await chain.next()
  await chain.rerender({ n: TOTAL })
  await settle(3600_000)
  expect(chain.chapters()).toEqual([TOTAL])
  await chain.rerender({ n: 1 })
  await settle()
  expect(chain.chapters()).toEqual([1])
  await chain.next()
  expect(chain.chapters()).toEqual([1, 2])
  expect(reads()).toEqual([1, 2, TOTAL])
})

it('đóng trình đọc rồi mở lại là một lần đọc mới', async () => {
  publish(text(1))
  const Reader = () => { useChain('mua-ha', 1); return null }
  // The session and its cache outlive the reader, as in the app.
  const app = await render(<SessionProvider><Reader /></SessionProvider>)
  await settle()
  await app.rerender(<SessionProvider>{null}</SessionProvider>)
  await app.rerender(<SessionProvider><Reader /></SessionProvider>)
  await settle()
  expect(reads()).toEqual([1, 1])
})
