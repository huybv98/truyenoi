'use client'

import { CheckCircle, Globe, SquaresFour, Trophy } from '@phosphor-icons/react'
import Link from 'next/link'
import { useState } from 'react'
import type { Genre } from '@truyenoi/api/types'
import { listHref } from '@truyenoi/api/story-query'
import { GenreSheet } from './GenreSheet'

const cell = 'group flex min-h-11 flex-col items-center gap-1.5 rounded-xl px-0.5 py-2 text-xs font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ac'
const icon = 'inline-flex size-11 items-center justify-center rounded-xl bg-acs text-ac transition-colors duration-150 group-hover:bg-acb group-hover:text-white'

// App only: the app has no Explore tab, so these are its way into lists.
export function QuickLinks({ genres }: { genres: Genre[] }) {
  const [open, setOpen] = useState(false)
  const links = [
    { href: listHref('rank'), label: 'Xếp hạng', Icon: Trophy },
    { href: listHref('done'), label: 'Hoàn thành', Icon: CheckCircle },
    { href: listHref('dich'), label: 'Truyện dịch', Icon: Globe },
  ]
  return (
    <div className="mt-3 grid grid-cols-4 gap-2 md:hidden">
      {links.map(({ href, label, Icon }) => (
        <Link key={label} href={href} className={cell}><i className={icon}><Icon size={20} /></i><span>{label}</span></Link>
      ))}
      <button type="button" onClick={() => setOpen(true)} className={cell}><i className={icon}><SquaresFour size={20} /></i><span>Thể loại</span></button>
      <GenreSheet open={open} onOpenChange={setOpen} genres={genres} />
    </div>
  )
}
