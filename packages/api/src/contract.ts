// Compatibility check against the released samples in contracts/: released apps must still find every field they know.
const jsonType = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v)

function diff(sample: unknown, actual: unknown, path: string[]): string[] {
  // A nullable field is null in one response and filled in another, so null says nothing about the type.
  if (sample === null || actual === null) return []
  if (jsonType(sample) !== jsonType(actual)) return [path.join('.') || '(root)']
  // Only the first sample item is read: a list holds one shape.
  if (Array.isArray(sample)) return sample.length ? (actual as unknown[]).flatMap((v, i) => diff(sample[0], v, [...path, String(i)])) : []
  if (typeof sample !== 'object') return []
  const got = actual as Record<string, unknown>
  return Object.entries(sample).flatMap(([k, v]) => (Object.hasOwn(got, k) ? diff(v, got[k], [...path, k]) : [[...path, k].join('.')]))
}

/** Paths present in `sample` that `actual` lacks or holds with another JSON type. */
export const missingFields = (sample: unknown, actual: unknown): string[] => diff(sample, actual, [])
