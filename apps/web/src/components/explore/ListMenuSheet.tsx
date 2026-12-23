'use client'

import Link from 'next/link'
import { BottomSheet } from '@/components/common/BottomSheet'
import type { Genre } from '@truyenoi/api/types'
import { listHref, PRESETS, type ListKey } from '@truyenoi/api/story-query'

// Same order and grouping as the prototype's MENU_L.
const MENU: (ListKey | '-')[] = ['hot', 'done', 'updated', 'dich', '-', 'comic', 'audio']
const linkCls = 'flex min-h-11 items-center rounded-lg px-2 text-base hover:bg-sf2 focus-visible:outline-2 focus-visible:outline-ac'

export function ListMenuSheet({ open, onOpenChange, genres }: { open: boolean; onOpenChange: (open: boolean) => void; genres: Genre[] }) {
  const close = () => onOpenChange(false)
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Danh sách">
      <ul>
        {MENU.map((k, i) => k === '-'
          ? <li key={i} role="separator" className="my-1 border-t border-bd" />
          : <li key={k}><Link href={listHref(k)} onClick={close} className={linkCls}>{PRESETS[k].title}</Link></li>)}
      </ul>
      <h3 className="mt-3 mb-2 px-2 text-xs font-semibold text-mu">Thể loại</h3>
      <ul className="flex flex-wrap gap-2">
        {genres.map((g) => (
          <li key={g.slug}>
            <Link href={`/kham-pha?genres=${g.slug}`} onClick={close} className="inline-flex min-h-11 items-center rounded-full bg-sf2 px-4 text-sm font-semibold hover:bg-acs hover:text-ac focus-visible:outline-2 focus-visible:outline-ac">{g.name}</Link>
          </li>
        ))}
      </ul>
    </BottomSheet>
  )
}
