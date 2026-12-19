'use client'

import { Bell, CaretLeft, MagnifyingGlass, Moon, Sun } from '@phosphor-icons/react'
import Link from 'next/link'
import { useEffect, useRef, type MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Logo } from '@/components/brand/Logo'
import type { Genre, Me } from '@/lib/api/types'
import { initials } from '@/lib/format'
import { UserAvatar } from '@/components/common/UserAvatar'
import { cn } from '@/lib/utils'
import { useTheme } from '@/components/theme/ThemeProvider'
import { MegaMenu } from './MegaMenu'
import { useUnread } from './unread'

const ibtn = 'inline-flex size-11 items-center justify-center rounded-lg text-fg hover:bg-sf2 focus-visible:outline-2 focus-visible:outline-ac md:size-9 md:pointer-coarse:size-11'
const navLink = 'inline-flex items-center rounded-full px-3.5 py-1.5 font-semibold focus-visible:outline-2 focus-visible:outline-ac pointer-coarse:min-h-11'

export function Header({ variant, title, viewer, genres, path }: {
  variant: 'main' | 'sub'; title?: string; viewer: Me | null; genres: Genre[]; path: string
}) {
  const { theme, toggle } = useTheme()
  const { count: unread } = useUnread()
  const router = useRouter()
  // history.length also counts pages from other sites, so track in-site navigation ourselves:
  // a push (any link, query-only ones included) grows history.length, a router.replace or back/forward does not.
  // shortcut: browsers cap history.length (about 50), so a session already at the cap before landing here
  // never sees growth and falls back to '/'. The same happens when we land on an entry that has forward history
  // (back from another site, or a bfcache restore): a push truncates those entries, so the length does not grow.
  // Upgrade by storing our own entry counter in history.state.
  const inSite = useRef(false)
  const baseline = useRef<number | null>(null)
  useEffect(() => {
    const len = window.history.length
    if (baseline.current === null) inSite.current = document.referrer.startsWith(window.location.origin)
    else if (len > baseline.current) inSite.current = true
    baseline.current = len
  }, [path])
  const back = (e: MouseEvent) => {
    // Let the browser handle new-tab / new-window clicks.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (inSite.current) router.back()
    else router.push('/')
  }
  // Never send the user back to an auth screen after logging in.
  const next = /^\/(dang-nhap|dang-ky|quen-mat-khau)/.test(path) ? '/' : path
  const cur = (on: boolean) => ({ 'aria-current': on ? ('page' as const) : undefined, className: cn(navLink, on ? 'bg-acs text-ac' : 'text-mu hover:text-fg') })

  return (
    <header className="sticky top-0 z-30 border-b border-bd bg-sf py-1.5">
      <div className="container-page flex items-center gap-3.5">
        {variant === 'sub' && (
          // A link (href="/") so it still works without history or JS
          <Link href="/" onClick={back} className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-semibold focus-visible:outline-2 focus-visible:outline-ac md:hidden">
            <CaretLeft size={20} aria-hidden /> {title}
          </Link>
        )}
        {variant === 'main' && <b className="md:hidden">{viewer ? `Xin chào, ${viewer.name}` : 'Xin chào!'}</b>}
        <Link href="/" className="hidden rounded-lg focus-visible:outline-2 focus-visible:outline-ac md:inline-flex"><Logo layout="inline" size="sm" /></Link>
        <nav aria-label="Chính" className="ml-2 hidden items-center gap-1 md:flex">
          <Link href="/" {...cur(path === '/')}>Trang chủ</Link>
          <MegaMenu genres={genres} active={path.startsWith('/kham-pha')} />
          <Link href="/tu-truyen" {...cur(path.startsWith('/tu-truyen'))}>Tủ truyện</Link>
        </nav>
        <div className="ml-auto flex items-center gap-0.5">
          <Link href="/kham-pha" aria-label="Tìm kiếm" className={ibtn}><MagnifyingGlass size={22} /></Link>
          {/* Both icons render; CSS picks one from data-theme, which ThemeScript sets before hydration. */}
          <button type="button" aria-label="Đổi sáng / tối" aria-pressed={theme === 'dark'} onClick={toggle} className={ibtn}>
            <Moon size={22} aria-hidden className="dark:hidden" /><Sun size={22} aria-hidden className="hidden dark:block" />
          </button>
          <Link href="/thong-bao" aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'} className={cn(ibtn, 'relative')}>
            <Bell size={22} aria-hidden />
            {unread > 0 && <span aria-hidden data-testid="bell-count" className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-acb px-1 text-2xs leading-none font-bold text-white md:top-0 md:right-0">{unread > 9 ? '9+' : unread}</span>}
          </Link>
          {viewer ? (
            <Link href="/toi" aria-label="Tài khoản" className="ml-1 hidden size-9 md:pointer-coarse:size-11 items-center justify-center overflow-hidden rounded-full bg-acs text-body font-bold text-ac focus-visible:outline-2 focus-visible:outline-ac md:inline-flex">
              {viewer.avatarUrl ? <UserAvatar name={viewer.name} url={viewer.avatarUrl} className="size-full" /> : initials(viewer.name)}
            </Link>
          ) : (
            <Link href={`/dang-nhap?next=${encodeURIComponent(next)}`} className="ml-1 hidden rounded-lg bg-acb px-3.5 py-1.5 font-bold text-white shadow-btn focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac md:inline-flex md:items-center md:pointer-coarse:min-h-11">Đăng nhập</Link>
          )}
        </div>
      </div>
    </header>
  )
}
