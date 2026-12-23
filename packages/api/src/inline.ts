export type InlineNode = string | { bold: InlineNode[] } | { italic: InlineNode[] }

// Only **bold**, *italic* and a leading "> " are understood.
// Markers nest (**a *b* c**). A single * only opens after a non-word character and closes before one, so 5*3*2 stays literal.
const WORD = /[\p{L}\p{N}]/u
const SPACE = /\s/
const at = (s: string, i: number): string => s[i] ?? ''

// Index of the marker that closes an opener whose content starts at `from`, or -1.
function findClose(s: string, from: number, marker: '*' | '**'): number {
  for (let j = from; j < s.length; j++) {
    if (s[j] !== '*' || j === from || SPACE.test(at(s, j - 1))) continue
    if (marker === '**') {
      if (!s.startsWith('**', j)) continue
      // In "***" the last two stars close the bold and the first belongs to the italic inside it.
      return at(s, j + 2) === '*' ? j + 1 : j
    }
    if (s.startsWith('**', j)) { j++; continue } // a nested bold, not our closer
    if (!WORD.test(at(s, j + 1))) return j
  }
  return -1
}

export function parseInline(text: string): InlineNode[] {
  const out: InlineNode[] = []
  let buf = ''
  for (let i = 0; i < text.length; i++) {
    const bold = text.startsWith('**', i)
    const len = bold ? 2 : 1
    if (text[i] === '*' && !SPACE.test(at(text, i + len)) && at(text, i + len) !== '' && (bold || !WORD.test(at(text, i - 1)))) {
      const close = findClose(text, i + len, bold ? '**' : '*')
      if (close > 0) {
        if (buf) { out.push(buf); buf = '' }
        const inner = parseInline(text.slice(i + len, close))
        out.push(bold ? { bold: inner } : { italic: inner })
        i = close + len - 1
        continue
      }
    }
    buf += text[i]
  }
  if (buf) out.push(buf)
  return out
}

// A quote paragraph; its text starts after these two characters.
export const isQuote = (text: string): boolean => text.startsWith('> ')
