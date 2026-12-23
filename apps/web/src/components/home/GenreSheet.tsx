'use client'

import Link from 'next/link'
import { BottomSheet } from '@/components/common/BottomSheet'
import type { Genre } from '@truyenoi/api/types'

export function GenreSheet({ open, onOpenChange, genres }: { open: boolean; onOpenChange: (open: boolean) => void; genres: Genre[] }) {
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Thể loại">
      <ul className="flex flex-wrap gap-2">
        {genres.map((g) => (
          <li key={g.slug}>
            <Link
              href={`/kham-pha?genres=${g.slug}`}
              onClick={() => onOpenChange(false)}
              className="inline-flex min-h-11 items-center rounded-full bg-sf2 px-4 text-sm font-semibold hover:bg-acs hover:text-ac focus-visible:outline-2 focus-visible:outline-ac"
            >
              {g.name}
            </Link>
          </li>
        ))}
      </ul>
    </BottomSheet>
  )
}
