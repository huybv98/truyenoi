import { PRESETS } from '@truyenoi/api/story-query'

// Canonical for the explore screen keeps only the preset: filters, sort and page would split one list into many URLs.
export function exploreCanonical(list: string | null | undefined): string {
  return list && Object.hasOwn(PRESETS, list) ? `/kham-pha?list=${list}` : '/kham-pha'
}
