const GB = 1024 ** 3

// Warn from 90%; a zero limit with any usage is already over.
export function usageLevel(used: number, limit: number): 'ok' | 'warn' {
  return used > 0 && used >= limit * 0.9 ? 'warn' : 'ok'
}

// Empty input means "use the default" (null); a comma is accepted as decimal separator (vi-VN).
export function gbInputToBytes(raw: string): number | null | 'invalid' {
  const s = raw.trim().replace(',', '.')
  if (s === '') return null
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * GB) : 'invalid'
}

export function bytesToGbInput(bytes: number | null): string {
  return bytes === null ? '' : String(Math.round((bytes / GB) * 100) / 100)
}
