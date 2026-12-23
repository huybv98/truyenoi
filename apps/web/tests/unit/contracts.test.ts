// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { missingFields } from '@truyenoi/api/contract'
import { CONTRACTS_DIR, prepare, samples } from '../../scripts/contracts'
import { resetMockState } from '@/server/mock/repo'

vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: 'reader' }) }), headers: async () => new Headers() }))

beforeAll(async () => {
  delete process.env.MOCK
  resetMockState()
  await prepare()
})

// missingFields passes an empty list or a null object, so a response like that would leave the sample below it unchecked.
function unchecked(sample: unknown, actual: unknown, at: string): string[] {
  if (typeof sample !== 'object' || sample === null || Object.keys(sample).length === 0) return []
  if (typeof actual !== 'object' || actual === null || Object.keys(actual).length === 0) return [at]
  const entries = Array.isArray(sample) ? Object.entries(sample.slice(0, 1)) : Object.entries(sample)
  return entries.flatMap(([k, v]) => unchecked(v, (actual as Record<string, unknown>)[k], `${at}.${k}`))
}

it('mỗi endpoint trong bảng có đúng một tệp mẫu', () => {
  expect(readdirSync(CONTRACTS_DIR).sort()).toEqual(Object.keys(samples).map((name) => `${name}.json`).sort())
})

it.each(Object.entries(samples))('%s còn đủ mọi trường của mẫu', async (name, request) => {
  const sample: unknown = JSON.parse(readFileSync(path.join(CONTRACTS_DIR, `${name}.json`), 'utf8'))
  const res = await request()
  expect(res.status).toBe(200)
  const actual: unknown = await res.json()
  expect(missingFields(sample, actual)).toEqual([])
  expect(unchecked(sample, actual, name)).toEqual([])
})
