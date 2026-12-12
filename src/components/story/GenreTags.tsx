import type { Genre } from '@/lib/api/types'
import { GENRE_TONE_CLASS, genreTone } from '@/lib/genre-tone'
import { cn } from '@/lib/utils'

export function GenreTags({ genres, max = 3 }: { genres: Genre[]; max?: number }) {
  const rest = genres.length - max
  return (
    <div className="flex flex-nowrap gap-1 overflow-hidden">
      {genres.slice(0, max).map((g) => (
        <span key={g.slug} className={cn('shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', GENRE_TONE_CLASS[genreTone(g.slug)])}>{g.name}</span>
      ))}
      {rest > 0 && <span className="shrink-0 px-1 py-0.5 text-xs font-semibold text-mu">+{rest}</span>}
    </div>
  )
}
