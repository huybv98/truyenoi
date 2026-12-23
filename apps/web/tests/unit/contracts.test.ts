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

// Paths where a filled sample value came back null or empty. Stricter than missingFields, which accepts null on either side:
// the mock data is controlled. A null breaks a released app's schema, and an empty list or object leaves the sample below it
// unchecked. Only the first item of a list is compared: later items hold legitimate nulls (a chapter without audio).
function emptied(sample: unknown, actual: unknown, at: string): string[] {
  if (sample !== null && actual === null) return [at]
  if (typeof sample !== 'object' || sample === null || Object.keys(sample).length === 0) return []
  if (typeof actual !== 'object' || actual === null || Object.keys(actual).length === 0) return [at]
  const entries = Array.isArray(sample) ? Object.entries(sample.slice(0, 1)) : Object.entries(sample)
  return entries.flatMap(([k, v]) => emptied(v, (actual as Record<string, unknown>)[k], `${at}.${k}`))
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
  expect(emptied(sample, actual, name)).toEqual([])
})
