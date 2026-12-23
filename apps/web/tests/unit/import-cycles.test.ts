import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

// Turbopack dev evaluated a route through media-url -> repo -> db/repo -> media-url with a half-built module and every
// story route answered 500, while tests and the production build passed. Static imports in src/server and in packages/api,
// which src/server imports, must form no cycle.
const ROOT = join(process.cwd(), 'src')
const API = join(process.cwd(), '../../packages/api/src')
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : []
})
const resolve = (from: string, spec: string): string | null => {
  const base = spec.startsWith('@/') ? join(ROOT, spec.slice(2)) : join(dirname(from), spec)
  for (const p of [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) try { if (statSync(p).isFile()) return p } catch { /* next */ }
  return null
}
// Static imports only (`import type` is erased; `await import()` is lazy and breaks no evaluation order).
const deps = (f: string) => [...readFileSync(f, 'utf8').matchAll(/^import (?!type )[^'"]*from '(@\/server\/[^']+|\.\.?\/[^']+)'/gm)].map((m) => resolve(f, m[1])).filter((p): p is string => p !== null)

it('src/server và packages/api không có vòng import tĩnh', () => {
  const graph = new Map([...files(join(ROOT, 'server')), ...files(API)].map((f) => [f, deps(f)]))
  const state = new Map<string, 'open' | 'done'>()
  const cycles: string[] = []
  const visit = (f: string, path: string[]) => {
    if (state.get(f) === 'done') return
    if (state.get(f) === 'open') { cycles.push([...path.slice(path.indexOf(f)), f].map((p) => relative(ROOT, p)).join(' -> ')); return }
    state.set(f, 'open')
    for (const d of graph.get(f) ?? []) visit(d, [...path, f])
    state.set(f, 'done')
  }
  for (const f of graph.keys()) visit(f, [])
  expect(cycles).toEqual([])
})
