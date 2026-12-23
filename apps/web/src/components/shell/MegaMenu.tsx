'use client'

import { CaretDown } from '@phosphor-icons/react'
import Link from 'next/link'
import { useId, useState } from 'react'
import type { Genre } from '@truyenoi/api/types'
import { PRESETS, type ListKey } from '@truyenoi/api/story-query'
import { cn } from '@/lib/utils'

const LISTS: (ListKey | '-')[] = ['hot', 'done', 'updated', 'dich', '-', 'comic', 'audio']
// Flex row so the text stays centred when a coarse pointer stretches the row to 44px.
const item = 'flex items-center rounded-lg px-2.5 py-1.5 text-sm pointer-coarse:min-h-11 hover:bg-acs hover:text-ac focus-visible:outline-2 focus-visible:outline-ac'

export function MegaMenu({ genres, active }: { genres: Genre[]; active: boolean }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
    >
      <Link
        href="/kham-pha"
        aria-expanded={open}
        aria-controls={panelId}
        aria-current={active ? 'page' : undefined}
        className={cn('inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 font-semibold focus-visible:outline-2 focus-visible:outline-ac pointer-coarse:min-h-11', active ? 'bg-acs text-ac' : 'text-mu hover:text-fg')}
      >
        Khám phá <CaretDown size={14} aria-hidden />
      </Link>
      {open && (
        // pt-2 bridges the hover gap between the link and the panel
        <div id={panelId} className="absolute top-full -left-3 z-40 pt-2">
          <div onClick={() => setOpen(false)} className="grid w-[600px] grid-cols-[190px_1fr] gap-4 rounded-2xl border border-line bg-sf p-3.5 shadow-3">
            <ul>
              {LISTS.map((k, i) =>
                k === '-' ? <li key={i} role="separator" className="my-1 border-t border-bd" /> : (
                  <li key={k}><Link href={`/kham-pha?list=${k}`} className={item}>{PRESETS[k].title}</Link></li>
                ),
              )}
            </ul>
            <div>
              <h4 className="mb-1 px-2.5 text-2xs font-semibold tracking-wider text-mu uppercase">Thể loại</h4>
              <ul className="grid grid-cols-3">
                {genres.map((g) => <li key={g.slug}><Link href={`/kham-pha?genres=${g.slug}`} className={item}>{g.name}</Link></li>)}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
