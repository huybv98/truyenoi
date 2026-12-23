import type { Genre } from '@truyenoi/api/types'
import { genreTone } from '@truyenoi/api/genre-tone'
import { GENRE_TONE_CLASS } from '@/lib/genre-tone-class'
import { cn } from '@/lib/utils'

// App rows fit 2 chips, web rows 3. Chips wrap into a hidden second line rather than
// being cut mid-word when a long genre name still does not fit.
export function GenreTags({ genres }: { genres: Genre[] }) {
  const more = (shown: number) => genres.length - shown
  return (
    <div className="flex min-w-0 gap-1">
      <div className="flex h-5 min-w-0 flex-wrap gap-1 overflow-hidden">
        {genres.slice(0, 3).map((g, i) => (
          <span key={g.slug} className={cn('whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', GENRE_TONE_CLASS[genreTone(g.slug)], i === 2 && 'max-md:hidden')}>{g.name}</span>
        ))}
      </div>
      {more(2) > 0 && <span className="shrink-0 px-1 py-0.5 text-xs font-semibold text-mu md:hidden">+{more(2)}</span>}
      {more(3) > 0 && <span className="shrink-0 px-1 py-0.5 text-xs font-semibold text-mu max-md:hidden">+{more(3)}</span>}
    </div>
  )
}
