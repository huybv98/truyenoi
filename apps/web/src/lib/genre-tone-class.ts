import type { GenreTone } from '@truyenoi/api/genre-tone'

// Static class names so Tailwind can see every tone; it scans only apps/web.
export const GENRE_TONE_CLASS: Record<GenreTone, string> = {
  1: 'bg-g1 text-g1-fg', 2: 'bg-g2 text-g2-fg', 3: 'bg-g3 text-g3-fg',
  4: 'bg-g4 text-g4-fg', 5: 'bg-g5 text-g5-fg', 6: 'bg-g6 text-g6-fg',
}
