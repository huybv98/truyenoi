'use client'

import { Book, Headphones, House, Image as ImageIcon, User } from '@phosphor-icons/react'
import Link from 'next/link'
import { useRef } from 'react'
import { useBottomChrome } from '@/lib/use-bottom-chrome'
import { cn } from '@/lib/utils'

export type NavKey = 'home' | 'comic' | 'audio' | 'library' | 'me'

const ITEMS = [
  { key: 'home', label: 'Trang chủ', href: '/', Icon: House },
  { key: 'comic', label: 'Truyện tranh', href: '/kham-pha?list=comic&type=comic', Icon: ImageIcon },
  { key: 'audio', label: 'Truyện audio', href: '/kham-pha?list=audio&type=audio', Icon: Headphones },
  { key: 'library', label: 'Tủ truyện', href: '/tu-truyen', Icon: Book },
  { key: 'me', label: 'Tôi', href: '/toi', Icon: User },
] as const

export function activeNavKey(pathname: string, sp: URLSearchParams): NavKey | null {
  if (pathname === '/') return 'home'
  if (pathname === '/tu-truyen') return 'library'
  if (pathname === '/toi') return 'me'
  if (pathname === '/kham-pha') {
    const t = sp.get('type') ?? sp.get('list')
    return t === 'comic' || t === 'audio' ? t : null
  }
  return null
}

export function BottomNav({ active }: { active: NavKey | null }) {
  const ref = useRef<HTMLElement>(null)
  useBottomChrome(ref)
  return (
    <nav ref={ref} aria-label="Menu dưới" className="sticky bottom-0 z-30 flex border-t border-bd bg-sf pb-[env(safe-area-inset-bottom)] md:hidden">
      {ITEMS.map(({ key, label, href, Icon }) => {
        const on = key === active
        return (
          <Link
            key={key}
            href={href}
            aria-current={on ? 'page' : undefined}
            className={cn('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-2xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ac', on ? 'font-bold text-ac' : 'text-mu')}
          >
            <Icon size={22} weight={on ? 'fill' : 'regular'} aria-hidden />
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
