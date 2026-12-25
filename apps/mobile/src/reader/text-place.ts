const clamp = (share: number): number => Math.min(1, Math.max(0, share || 0))

/** Where each paragraph begins, and last where the final one ends. The 40 stand for the space around a paragraph and its half-full last line. */
export function cumulative(paragraphs: string[]): number[] {
  const cum = [0]
  for (const text of paragraphs) cum.push(cum[cum.length - 1] + text.length + 40)
  return cum
}

/**
 * The 0–1 place in the chapter of the point `frac` (0–1) down paragraph `index`. By the length of the text, not by pixels:
 * the web and phones with other text sizes share it, and rows that were never drawn have no height.
 */
export function toOffset(cum: number[], index: number, frac: number): number {
  const total = cum[cum.length - 1]
  return total === 0 ? 0 : (cum[index] + clamp(frac) * (cum[index + 1] - cum[index])) / total
}

/** The paragraph at that place, and how far down it. */
export function fromOffset(cum: number[], offset: number): { index: number; frac: number } {
  const target = clamp(offset) * cum[cum.length - 1]
  if (cum.length === 1) return { index: 0, frac: 0 }
  const after = cum.findIndex((start) => start > target)
  // The end of the chapter lies behind every start.
  const index = after === -1 ? cum.length - 2 : after - 1
  return { index, frac: clamp((target - cum[index]) / (cum[index + 1] - cum[index])) }
}
