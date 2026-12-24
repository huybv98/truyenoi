// The last path segment, dashes as spaces: /truyen/kiem-tam-van-dao-x → "kiem tam van dao x".
export function addressWords(path: string): string {
  const last = path.split('/').filter(Boolean).pop() ?? ''
  try { return decodeURIComponent(last).replace(/-/g, ' ').trim() } catch { return last.replace(/-/g, ' ').trim() }
}

/** What to offer instead of a page that does not exist. */
export async function findSimilar<T>(words: string, find: (words: string) => Promise<T[]>): Promise<T[]> {
  const found = await find(words)
  const all = words.split(/\s+/)
  // A typo usually sits at the end of a slug ("…-van-dao-x"), so one retry drops the last word.
  return found.length || all.length < 2 ? found : find(all.slice(0, -1).join(' '))
}
