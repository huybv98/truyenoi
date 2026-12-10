'use client'

import { Bell, CaretLeft, MagnifyingGlass, Moon, Sun } from '@phosphor-icons/react'
import Link from 'next/link'
import type { MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Logo } from '@/components/brand/Logo'
import type { Genre, Me } from '@/lib/api/types'
import { cn } from '@/lib/utils'
import { useTheme } from '@/components/theme/ThemeProvider'
import { MegaMenu } from './MegaMenu'

const ibtn = 'inline-flex size-11 items-center justify-center rounded-lg text-fg hover:bg-sf focus-visible:outline-2 focus-visible:outline-ac md:size-9'
const navLink = 'rounded-lg px-3 py-1.5 focus-visible:outline-2 focus-visible:outline-ac'

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

export function Header({ variant, title, viewer, genres, path }: {
  variant: 'main' | 'sub'; title?: string; viewer: Me | null; genres: Genre[]; path: string
}) {
  const { theme, toggle } = useTheme()
  const router = useRouter()
  const back = (e: MouseEvent) => {
    e.preventDefault()
    if (window.history.length > 1) router.back()
    else router.push('/')
  }
  // Never send the user back to an auth screen after logging in.
  const next = /^\/(dang-nhap|dang-ky|quen-mat-khau)/.test(path) ? '/' : path
  const cur = (on: boolean) => ({ 'aria-current': on ? ('page' as const) : undefined, className: cn(navLink, on ? 'bg-acs font-semibold text-ac' : 'text-mu hover:text-fg') })

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3.5 border-b border-bd bg-bg px-4 py-1.5 md:px-6">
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
        <button type="button" aria-label="Đổi sáng / tối" onClick={toggle} className={ibtn}>{theme === 'dark' ? <Sun size={22} /> : <Moon size={22} />}</button>
        <Link href="/thong-bao" aria-label="Thông báo" className={ibtn}><Bell size={22} /></Link>
        {viewer ? (
          <Link href="/toi" aria-label="Tài khoản" className="ml-1 hidden size-9 items-center justify-center rounded-full bg-acs text-[13px] font-bold text-ac focus-visible:outline-2 focus-visible:outline-ac md:inline-flex">{initials(viewer.name)}</Link>
        ) : (
          <Link href={`/dang-nhap?next=${encodeURIComponent(next)}`} className="ml-1 hidden rounded-[10px] bg-acb px-3 py-1.5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ac md:inline-flex">Đăng nhập</Link>
        )}
      </div>
    </header>
  )
}
