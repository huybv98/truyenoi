// Chapter ids contain ':' which can arrive percent-encoded; a malformed escape (URIError) means no such resource.
export function decodeParam(raw: string): string | null {
  try {
    return decodeURIComponent(raw)
  } catch {
    return null
  }
}

// ?trang= comes from the URL bar: only a finite integer >= 1 counts, anything else is page 1.
export function pageParam(raw: string | undefined): number {
  const n = Math.floor(Number(raw))
  return Number.isSafeInteger(n) && n >= 1 ? n : 1
}
