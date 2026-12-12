export type GenreTone = 1 | 2 | 3 | 4 | 5 | 6

// Spec C 6.3: fixed tones for the 13 seeded genres, so neighbours in a story's tag row rarely share a colour.
const FIXED: Record<string, GenreTone> = {
  'tien-hiep': 1, 'huyen-huyen': 6, 'kiem-hiep': 5, 'ngon-tinh': 2, 'do-thi': 5, 'hoc-duong': 4, 'hanh-dong': 3,
  'phieu-luu': 4, 'ky-ao': 6, 'kinh-di': 3, 'trinh-tham': 6, 'hai-huoc': 4, 'doi-thuong': 1,
}

export function genreTone(slug: string): GenreTone {
  const fixed = FIXED[slug]
  if (fixed) return fixed
  let sum = 0
  for (const ch of slug) sum += ch.charCodeAt(0)
  return ((sum % 6) + 1) as GenreTone
}

// Static class names so Tailwind can see every tone.
export const GENRE_TONE_CLASS: Record<GenreTone, string> = {
  1: 'bg-g1 text-g1-fg', 2: 'bg-g2 text-g2-fg', 3: 'bg-g3 text-g3-fg',
  4: 'bg-g4 text-g4-fg', 5: 'bg-g5 text-g5-fg', 6: 'bg-g6 text-g6-fg',
}
