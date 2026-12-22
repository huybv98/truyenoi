// @vitest-environment node
import { S3Client } from '@aws-sdk/client-s3'
import type { Mock } from 'vitest'

vi.mock('@/server/env', () => ({ serverEnv: () => ({ s3: { endpoint: 'http://s3.example', region: 'auto', bucket: 'b', accessKeyId: 'k', secretAccessKey: 's' } }) }))

// One cast: send's overloads cannot be mocked with a plain reply object.
const send = vi.spyOn(S3Client.prototype, 'send') as unknown as Mock<(c: { input: unknown }) => Promise<unknown>>
// A fresh module each test: the 1-hour backup cache lives in module state.
const load = async () => (await import('@/server/storage')).backupBytes
const page = (sizes: number[], next?: string) => ({ Contents: sizes.map((Size, i) => ({ Key: `backups/${i}.sql.gz`, Size })), IsTruncated: next !== undefined, NextContinuationToken: next })

beforeEach(() => {
  vi.resetModules()
  send.mockReset()
})
afterEach(() => vi.useRealTimers())

it('cộng cỡ mọi tệp dưới backups/, qua nhiều trang', async () => {
  send.mockResolvedValueOnce(page([100, 200], 't2')).mockResolvedValueOnce(page([5]))
  expect(await (await load())()).toBe(305)
  const inputs = send.mock.calls.map(([c]) => c.input)
  expect(inputs).toEqual([{ Bucket: 'b', Prefix: 'backups/' }, { Bucket: 'b', Prefix: 'backups/', ContinuationToken: 't2' }])
})

it('nhớ 1 giờ', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  send.mockImplementation(async () => page([7]))
  const backupBytes = await load()
  expect(await backupBytes()).toBe(7)
  vi.advanceTimersByTime(3600_000 - 1)
  expect(await backupBytes()).toBe(7)
  expect(send).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(1)
  await backupBytes()
  expect(send).toHaveBeenCalledTimes(2)
})

it('lỗi thì giữ số đo tốt gần nhất, chưa có thì 0, và ghi log', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.useFakeTimers({ toFake: ['Date'] })
  send.mockRejectedValueOnce(new Error('down'))
  const backupBytes = await load()
  expect(await backupBytes()).toBe(0)
  vi.advanceTimersByTime(3600_000)
  send.mockResolvedValueOnce(page([9]))
  expect(await backupBytes()).toBe(9)
  vi.advanceTimersByTime(3600_000)
  send.mockRejectedValueOnce(new Error('down'))
  expect(await backupBytes()).toBe(9)
  expect(log).toHaveBeenCalledTimes(2)
  log.mockRestore()
})

it('deleteObjects trả về khóa kho chưa xóa được: khóa bị từ chối và cả lô có lệnh gọi lỗi', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const keys = Array.from({ length: 1001 }, (_, i) => `page/k-${i}.webp`)
  send.mockResolvedValueOnce({ Errors: [{ Key: 'page/k-5.webp', Code: 'InternalError' }] }).mockRejectedValueOnce(new Error('down'))
  const { deleteObjects } = await import('@/server/storage')
  expect(await deleteObjects(keys)).toEqual(['page/k-5.webp', 'page/k-1000.webp'])
  expect(send).toHaveBeenCalledTimes(2)
  expect(log).toHaveBeenCalledTimes(2)
  log.mockRestore()
})
