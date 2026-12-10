import type { Genre } from '@/lib/api/types'

export function GenreTags({ genres, max = 3 }: { genres: Genre[]; max?: number }) {
  const rest = genres.length - max
  return (
    <div className="flex flex-nowrap gap-1 overflow-hidden">
      {genres.slice(0, max).map((g) => (
        <span key={g.slug} className="shrink-0 whitespace-nowrap rounded-md bg-acs px-2 py-0.5 text-xs font-semibold text-ac">{g.name}</span>
      ))}
      {rest > 0 && <span className="shrink-0 px-1 py-0.5 text-xs font-semibold text-mu">+{rest}</span>}
    </div>
  )
}
